// Cache manager tests

import { describe, it, expect, beforeEach } from 'vitest'
import { createCacheManager, createFormCache } from '../../src/background/cache-manager.ts'
import { createMemoryStorage } from '../../src/background/storage.ts'
import type { StorageAPI } from '../../src/background/storage.ts'
import type { UserCorrection } from '../../src/types/cache.ts'

describe('CacheManager', () => {
  let storage: StorageAPI
  let cacheManager: ReturnType<typeof createCacheManager>

  beforeEach(() => {
    storage = createMemoryStorage()
    cacheManager = createCacheManager(storage)
  })

  describe('getCachedMapping', () => {
    it('should return null for non-existent cache', async () => {
      const result = await cacheManager.getCachedMapping('nonexistent')
      expect(result).toBeNull()
    })

    it('should return cached mapping and increment hit count', async () => {
      const cache = createFormCache('hash1', 'https://example.com', 'example.com', [
        { fieldId: 'f1', profileKey: 'basic.lastName', value: '', confidence: 0.95, source: 'autocomplete' },
      ])

      await cacheManager.setCachedMapping(cache)
      const result = await cacheManager.getCachedMapping('hash1')

      expect(result).not.toBeNull()
      expect(result!.hitCount).toBe(2) // original 1 + 1
      expect(result!.mappings).toHaveLength(1)
    })

    it('should update lastUsedAt on access', async () => {
      const cache = createFormCache('hash2', 'https://example.com', 'example.com', [])
      await cacheManager.setCachedMapping(cache)

      const before = cache.lastUsedAt
      // Small delay to ensure different timestamp
      await new Promise((resolve) => setTimeout(resolve, 10))

      const result = await cacheManager.getCachedMapping('hash2')
      expect(result!.lastUsedAt).not.toBe(before)
    })
  })

  describe('setCachedMapping', () => {
    it('should store cache entry', async () => {
      const cache = createFormCache('hash3', 'https://test.com', 'test.com', [
        { fieldId: 'f1', profileKey: 'basic.email', value: '', confidence: 0.8, source: 'name' },
      ])

      await cacheManager.setCachedMapping(cache)
      const result = await cacheManager.getCachedMapping('hash3')

      expect(result).not.toBeNull()
      expect(result!.domain).toBe('test.com')
    })
  })

  describe('invalidateCache', () => {
    it('should remove cache entry', async () => {
      const cache = createFormCache('hash4', 'https://example.com', 'example.com', [])
      await cacheManager.setCachedMapping(cache)
      await cacheManager.invalidateCache('hash4')

      const result = await cacheManager.getCachedMapping('hash4')
      expect(result).toBeNull()
    })

    it('should not throw for non-existent cache', async () => {
      await expect(
        cacheManager.invalidateCache('nonexistent'),
      ).resolves.not.toThrow()
    })
  })

  describe('corrections', () => {
    const correction: UserCorrection = {
      id: 'c1',
      domain: 'example.com',
      formHash: 'hash5',
      fieldId: 'f1',
      originalProfileKey: 'basic.lastName',
      correctedProfileKey: 'basic.firstName',
      correctedValue: 'REDACTED_FIRST',
      createdAt: '2024-01-01T00:00:00Z',
    }

    it('should add and retrieve corrections', async () => {
      await cacheManager.addCorrection(correction)
      const corrections = await cacheManager.getCorrections()

      expect(corrections).toHaveLength(1)
      expect(corrections[0].id).toBe('c1')
    })

    it('should accumulate multiple corrections', async () => {
      await cacheManager.addCorrection(correction)
      await cacheManager.addCorrection({
        ...correction,
        id: 'c2',
        fieldId: 'f2',
      })

      const corrections = await cacheManager.getCorrections()
      expect(corrections).toHaveLength(2)
    })

    it('should filter corrections by form hash', async () => {
      await cacheManager.addCorrection(correction)
      await cacheManager.addCorrection({
        ...correction,
        id: 'c2',
        formHash: 'other-hash',
      })

      const filtered = await cacheManager.getCorrectionsByFormHash('hash5')
      expect(filtered).toHaveLength(1)
      expect(filtered[0].formHash).toBe('hash5')
    })

    it('should return empty array for no corrections', async () => {
      const corrections = await cacheManager.getCorrections()
      expect(corrections).toHaveLength(0)
    })
  })

  describe('pruneOldCaches', () => {
    it('should remove old caches with low hit count', async () => {
      // Create a cache with old date and low hits
      const oldCache = {
        formHash: 'old-hash',
        url: 'https://example.com',
        domain: 'example.com',
        mappings: [],
        createdAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString(), // 31 days ago
        hitCount: 1,
        lastUsedAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString(),
      }

      await storage.set('formCache:old-hash', oldCache)
      const pruned = await cacheManager.pruneOldCaches()
      expect(pruned).toBe(1)

      const result = await cacheManager.getCachedMapping('old-hash')
      expect(result).toBeNull()
    })

    it('should keep old caches with high hit count', async () => {
      const popularCache = {
        formHash: 'popular-hash',
        url: 'https://example.com',
        domain: 'example.com',
        mappings: [],
        createdAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString(),
        hitCount: 5,
        lastUsedAt: new Date().toISOString(),
      }

      await storage.set('formCache:popular-hash', popularCache)
      const pruned = await cacheManager.pruneOldCaches()
      expect(pruned).toBe(0)
    })

    it('should keep recent caches regardless of hit count', async () => {
      const recentCache = createFormCache('recent-hash', 'https://example.com', 'example.com', [])
      await cacheManager.setCachedMapping(recentCache)

      const pruned = await cacheManager.pruneOldCaches()
      expect(pruned).toBe(0)
    })
  })
})

describe('createFormCache', () => {
  it('should create a cache with correct properties', () => {
    const mappings = [
      { fieldId: 'f1', profileKey: 'basic.email', value: '[REDACTED_EMAIL]', confidence: 0.95, source: 'autocomplete' as const },
    ]

    const cache = createFormCache('hash', 'https://example.com/form', 'example.com', mappings)

    expect(cache.formHash).toBe('hash')
    expect(cache.url).toBe('https://example.com/form')
    expect(cache.domain).toBe('example.com')
    expect(cache.mappings).toEqual(mappings)
    expect(cache.hitCount).toBe(1)
    expect(cache.createdAt).toBeDefined()
    expect(cache.lastUsedAt).toBeDefined()
  })
})
