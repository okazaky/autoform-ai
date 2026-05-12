// Mapping service - orchestrates rule engine, LLM, cache, and profile resolution
// Pipeline: cache → rules → LLM (unmatched only) → corrections → value resolve → cache save

import type { FormField, PageContext, FieldMapping } from '../types/mapping.ts'
import type { Profile } from '../types/profile.ts'
import { matchFields } from './rule-engine.ts'
import { resolveProfileValue } from './profile-resolver.ts'
import { createFormCache } from './cache-manager.ts'
import type { CacheManager } from './cache-manager.ts'
import type { ClaudeApiClient } from './claude-api.ts'
import type { StorageAPI } from './storage.ts'

export interface MappingServiceConfig {
  readonly claudeApi: ClaudeApiClient | null
  readonly cacheManager: CacheManager
  readonly storage: StorageAPI
}

export interface MappingResult {
  readonly mappings: readonly FieldMapping[]
  readonly formHash: string
  readonly cached: boolean
}

export interface MappingService {
  readonly analyzeAndMap: (
    fields: readonly FormField[],
    pageContext: PageContext,
    formHash: string,
    profile: Profile,
  ) => Promise<MappingResult>
}

/**
 * Get all profile key paths (dot-notation) from the profile schema.
 */
function getProfileKeys(profile: Profile): readonly string[] {
  const keys: string[] = []

  function walk(obj: unknown, prefix: string): void {
    if (obj === null || obj === undefined || typeof obj !== 'object') return

    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      const path = prefix ? `${prefix}.${key}` : key
      if (
        value !== null &&
        value !== undefined &&
        typeof value === 'object' &&
        'value' in value &&
        'enabled' in value
      ) {
        keys.push(path)
      } else if (typeof value === 'object' && value !== null) {
        walk(value, path)
      }
    }
  }

  walk(profile.basic, 'basic')
  walk(profile.address, 'address')
  walk(profile.work, 'work')
  walk(profile.financial, 'financial')
  walk(profile.social, 'social')

  // Custom fields
  for (const key of Object.keys(profile.custom)) {
    keys.push(`custom.${key}`)
  }

  return keys
}

export function createMappingService(
  config: MappingServiceConfig,
): MappingService {
  return {
    async analyzeAndMap(
      fields: readonly FormField[],
      pageContext: PageContext,
      formHash: string,
      profile: Profile,
    ): Promise<MappingResult> {
      // Step 1: Check cache
      const cached = await config.cacheManager.getCachedMapping(formHash)
      if (cached) {
        // Re-resolve values with current profile
        const resolvedMappings = cached.mappings.map((m) => ({
          ...m,
          value: resolveProfileValue(profile, m.profileKey) ?? '',
        }))
        return { mappings: resolvedMappings, formHash, cached: true }
      }

      // Step 2: Rule engine matching
      const ruleMatches = matchFields(fields)
      const matchedFieldIds = new Set(ruleMatches.map((m) => m.fieldId))
      const unmatchedFields = fields.filter((f) => !matchedFieldIds.has(f.id))

      // Step 3: LLM for unmatched fields (if API configured)
      let llmMatches: readonly FieldMapping[] = []
      if (config.claudeApi && unmatchedFields.length > 0) {
        try {
          const profileKeys = getProfileKeys(profile)
          const corrections = await config.cacheManager.getCorrectionsByFormHash(formHash)

          llmMatches = await config.claudeApi.mapFields({
            fields: unmatchedFields,
            pageContext,
            profileKeys,
            corrections: corrections.length > 0 ? corrections : undefined,
          })
        } catch (error) {
          console.error('AutoForm AI: LLM mapping failed, using rules only', error)
        }
      }

      // Step 4: Merge rule + LLM mappings
      const allMappings = [...ruleMatches, ...llmMatches]

      // Step 5: Apply corrections
      const corrections = await config.cacheManager.getCorrectionsByFormHash(formHash)
      const correctedMappings = allMappings.map((mapping) => {
        const correction = corrections.find((c) => c.fieldId === mapping.fieldId)
        if (correction) {
          return {
            ...mapping,
            profileKey: correction.correctedProfileKey,
            confidence: 1.0,
            source: mapping.source,
          }
        }
        return mapping
      })

      // Step 6: Resolve values
      const resolvedMappings = correctedMappings.map((m) => ({
        ...m,
        value: resolveProfileValue(profile, m.profileKey) ?? '',
      }))

      // Step 7: Save to cache
      const domain = new URL(pageContext.url).hostname
      const cache = createFormCache(formHash, pageContext.url, domain, correctedMappings)
      await config.cacheManager.setCachedMapping(cache)

      return { mappings: resolvedMappings, formHash, cached: false }
    },
  }
}
