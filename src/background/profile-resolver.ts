// Profile value resolver
// Resolves dot-notation profile keys (e.g. "basic.lastName") to actual values

import type { Profile } from '../types/profile.ts'
import type { FieldMapping } from '../types/mapping.ts'

export interface ResolvedMapping extends FieldMapping {
  readonly value: string
}

/**
 * Resolve a dot-notation profile key to a value from the profile.
 * e.g. "basic.lastName" → profile.basic.lastName.value
 * e.g. "financial.creditCard.name" → profile.financial.creditCard.name.value
 */
export function resolveProfileValue(
  profile: Profile,
  profileKey: string,
): string | null {
  const parts = profileKey.split('.')
  if (parts.length < 2) {
    return null
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let current: any = profile

  // Navigate to the field, all parts except the last are intermediate objects
  for (const part of parts) {
    if (current === null || current === undefined) {
      return null
    }
    current = current[part]
  }

  // current should now be a Field<T> with { value, enabled }
  if (
    current !== null &&
    current !== undefined &&
    typeof current === 'object' &&
    'value' in current &&
    'enabled' in current
  ) {
    if (!current.enabled) {
      return null
    }
    return String(current.value)
  }

  return null
}

/**
 * Resolve values for an array of mappings using the profile.
 * Returns new mappings with values filled in.
 */
export function resolveMappingValues(
  profile: Profile,
  mappings: readonly FieldMapping[],
): readonly ResolvedMapping[] {
  return mappings.map((mapping) => {
    const value = resolveProfileValue(profile, mapping.profileKey)
    return {
      ...mapping,
      value: value ?? '',
    }
  })
}
