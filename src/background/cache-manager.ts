// Cache manager for form mapping results
// Uses form structure hash as cache key for fast lookup

import type { FormCache, UserCorrection } from '../types/cache.ts'
import type { FieldMapping } from '../types/mapping.ts'
import type { StorageAPI } from './storage.ts'

const CACHE_PREFIX = 'formCache:'
const CORRECTIONS_KEY = 'corrections'
const MAX_CACHE_AGE_MS = 30 * 24 * 60 * 60 * 1000 // 30 days
const MIN_HIT_COUNT = 2

export interface CacheManager {
  readonly getCachedMapping: (formHash: string) => Promise<FormCache | null>
  readonly setCachedMapping: (cache: FormCache) => Promise<void>
  readonly invalidateCache: (formHash: string) => Promise<void>
  readonly addCorrection: (correction: UserCorrection) => Promise<void>
  readonly getCorrections: () => Promise<readonly UserCorrection[]>
  readonly getCorrectionsByFormHash: (formHash: string) => Promise<readonly UserCorrection[]>
  readonly pruneOldCaches: () => Promise<number>
}

export function createCacheManager(storage: StorageAPI): CacheManager {
  return {
    async getCachedMapping(formHash: string): Promise<FormCache | null> {
      const cache = await storage.get<FormCache>(`${CACHE_PREFIX}${formHash}`)
      if (!cache) return null

      // Update hit count and last used time
      const updated: FormCache = {
        ...cache,
        hitCount: cache.hitCount + 1,
        lastUsedAt: new Date().toISOString(),
      }
      await storage.set(`${CACHE_PREFIX}${formHash}`, updated)

      return updated
    },

    async setCachedMapping(cache: FormCache): Promise<void> {
      await storage.set(`${CACHE_PREFIX}${cache.formHash}`, cache)
    },

    async invalidateCache(formHash: string): Promise<void> {
      await storage.remove(`${CACHE_PREFIX}${formHash}`)
    },

    async addCorrection(correction: UserCorrection): Promise<void> {
      const corrections = await storage.get<UserCorrection[]>(CORRECTIONS_KEY) ?? []
      await storage.set(CORRECTIONS_KEY, [...corrections, correction])
    },

    async getCorrections(): Promise<readonly UserCorrection[]> {
      return (await storage.get<UserCorrection[]>(CORRECTIONS_KEY)) ?? []
    },

    async getCorrectionsByFormHash(
      formHash: string,
    ): Promise<readonly UserCorrection[]> {
      const corrections = await this.getCorrections()
      return corrections.filter((c) => c.formHash === formHash)
    },

    async pruneOldCaches(): Promise<number> {
      const all = await storage.getAll()
      const now = Date.now()
      let pruned = 0

      for (const [key, value] of Object.entries(all)) {
        if (!key.startsWith(CACHE_PREFIX)) continue

        const cache = value as FormCache
        const age = now - new Date(cache.createdAt).getTime()

        if (age > MAX_CACHE_AGE_MS && cache.hitCount < MIN_HIT_COUNT) {
          await storage.remove(key)
          pruned++
        }
      }

      return pruned
    },
  }
}

/**
 * Create a new FormCache entry.
 */
export function createFormCache(
  formHash: string,
  url: string,
  domain: string,
  mappings: readonly FieldMapping[],
): FormCache {
  const now = new Date().toISOString()
  return {
    formHash,
    url,
    domain,
    mappings,
    createdAt: now,
    hitCount: 1,
    lastUsedAt: now,
  }
}
