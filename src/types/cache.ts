// Cache and correction types per requirements §2.4

import type { FieldMapping } from './mapping.ts'

export interface FormCache {
  readonly formHash: string // hash of form structure
  readonly url: string
  readonly domain: string
  readonly mappings: readonly FieldMapping[]
  readonly createdAt: string // ISO 8601
  readonly hitCount: number
  readonly lastUsedAt: string // ISO 8601
}

export interface UserCorrection {
  readonly id: string
  readonly domain: string
  readonly formHash: string
  readonly fieldId: string
  readonly originalProfileKey: string
  readonly correctedProfileKey: string
  readonly correctedValue: string
  readonly createdAt: string // ISO 8601
}

export interface CacheStore {
  readonly caches: Readonly<Record<string, FormCache>> // keyed by formHash
  readonly corrections: readonly UserCorrection[]
}
