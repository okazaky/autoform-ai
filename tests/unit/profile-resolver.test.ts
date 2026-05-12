// Profile resolver tests

import { describe, it, expect } from 'vitest'
import { resolveProfileValue, resolveMappingValues } from '../../src/background/profile-resolver.ts'
import type { Profile } from '../../src/types/profile.ts'
import type { FieldMapping } from '../../src/types/mapping.ts'
import { createEmptyField, createDisabledField } from '../../src/types/profile.ts'

function createTestProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'test-id',
    name: 'Test Profile',
    isDefault: true,
    domainBindings: [],
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
    basic: {
      lastName: createEmptyField('REDACTED_LAST'),
      firstName: createEmptyField('REDACTED_FIRST'),
      lastNameKana: createEmptyField('タナカ'),
      firstNameKana: createEmptyField('タロウ'),
      lastNameRomaji: createEmptyField('REDACTED_LAST'),
      firstNameRomaji: createEmptyField('REDACTED_FIRST'),
      email: createEmptyField('[REDACTED_EMAIL]'),
      emailSub: createEmptyField(''),
      phone: createEmptyField('[REDACTED_PHONE]'),
      phoneMobile: createEmptyField('[REDACTED_MOBILE]'),
      birthday: createEmptyField('1990-01-15'),
      gender: createEmptyField('male'),
      nationality: createEmptyField('JP'),
    },
    address: {
      postalCode: createEmptyField('100-0001'),
      prefecture: createEmptyField('東京都'),
      city: createEmptyField('[REDACTED_CITY]'),
      town: createEmptyField('[REDACTED_STREET]'),
      building: createEmptyField('[REDACTED_BUILDING]'),
      addressLine1: createEmptyField(''),
      addressLine2: createEmptyField(''),
      state: createEmptyField(''),
      country: createEmptyField('Japan'),
    },
    work: {
      company: createEmptyField('Test Corp'),
      department: createEmptyField('Engineering'),
      title: createEmptyField('Engineer'),
      companyPhone: createEmptyField('[REDACTED_WORK_PHONE]'),
      companyEmail: createEmptyField('[REDACTED_WORK_EMAIL]'),
      companyAddress: {
        postalCode: createEmptyField(''),
        prefecture: createEmptyField(''),
        city: createEmptyField(''),
        town: createEmptyField(''),
        building: createEmptyField(''),
        addressLine1: createEmptyField(''),
        addressLine2: createEmptyField(''),
        state: createEmptyField(''),
        country: createEmptyField(''),
      },
      industry: createEmptyField(''),
      employeeCount: createEmptyField(''),
    },
    financial: {
      creditCard: {
        number: createEmptyField(''),
        name: createEmptyField(''),
        expiry: createEmptyField(''),
      },
      bankAccount: {
        bankName: createEmptyField(''),
        branchName: createEmptyField(''),
        accountType: createEmptyField(''),
        accountNumber: createEmptyField(''),
        accountHolder: createEmptyField(''),
      },
    },
    social: {
      website: createEmptyField('https://example.com'),
      twitter: createEmptyField(''),
      facebook: createEmptyField(''),
      linkedin: createEmptyField(''),
      github: createEmptyField('redacted_handle'),
      instagram: createEmptyField(''),
    },
    custom: {},
    ...overrides,
  }
}

describe('resolveProfileValue', () => {
  const profile = createTestProfile()

  it('should resolve basic.lastName', () => {
    expect(resolveProfileValue(profile, 'basic.lastName')).toBe('REDACTED_LAST')
  })

  it('should resolve basic.email', () => {
    expect(resolveProfileValue(profile, 'basic.email')).toBe('[REDACTED_EMAIL]')
  })

  it('should resolve address.postalCode', () => {
    expect(resolveProfileValue(profile, 'address.postalCode')).toBe('100-0001')
  })

  it('should resolve work.company', () => {
    expect(resolveProfileValue(profile, 'work.company')).toBe('Test Corp')
  })

  it('should resolve social.github', () => {
    expect(resolveProfileValue(profile, 'social.github')).toBe('redacted_handle')
  })

  it('should resolve deep nested path (financial.creditCard.name)', () => {
    const p = createTestProfile({
      financial: {
        creditCard: {
          number: createEmptyField(''),
          name: createEmptyField('REDACTED CARDHOLDER'),
          expiry: createEmptyField(''),
        },
        bankAccount: {
          bankName: createEmptyField(''),
          branchName: createEmptyField(''),
          accountType: createEmptyField(''),
          accountNumber: createEmptyField(''),
          accountHolder: createEmptyField(''),
        },
      },
    })
    expect(resolveProfileValue(p, 'financial.creditCard.name')).toBe('REDACTED CARDHOLDER')
  })

  it('should return null for disabled fields', () => {
    const p = createTestProfile({
      basic: {
        ...createTestProfile().basic,
        phone: createDisabledField('[REDACTED_PHONE]'),
      },
    })
    expect(resolveProfileValue(p, 'basic.phone')).toBeNull()
  })

  it('should return null for invalid key', () => {
    expect(resolveProfileValue(profile, 'nonexistent.key')).toBeNull()
  })

  it('should return null for single-part key', () => {
    expect(resolveProfileValue(profile, 'basic')).toBeNull()
  })

  it('should return null for empty key', () => {
    expect(resolveProfileValue(profile, '')).toBeNull()
  })

  it('should return empty string for empty value field', () => {
    expect(resolveProfileValue(profile, 'basic.emailSub')).toBe('')
  })
})

describe('resolveMappingValues', () => {
  const profile = createTestProfile()

  it('should resolve values for all mappings', () => {
    const mappings: FieldMapping[] = [
      { fieldId: 'f1', profileKey: 'basic.lastName', value: '', confidence: 0.95, source: 'autocomplete' },
      { fieldId: 'f2', profileKey: 'basic.email', value: '', confidence: 0.8, source: 'name' },
      { fieldId: 'f3', profileKey: 'address.postalCode', value: '', confidence: 0.7, source: 'label' },
    ]

    const resolved = resolveMappingValues(profile, mappings)

    expect(resolved).toHaveLength(3)
    expect(resolved[0].value).toBe('REDACTED_LAST')
    expect(resolved[1].value).toBe('[REDACTED_EMAIL]')
    expect(resolved[2].value).toBe('100-0001')
  })

  it('should use empty string for unresolvable keys', () => {
    const mappings: FieldMapping[] = [
      { fieldId: 'f1', profileKey: 'nonexistent.key', value: '', confidence: 0.5, source: 'llm' },
    ]

    const resolved = resolveMappingValues(profile, mappings)
    expect(resolved[0].value).toBe('')
  })

  it('should preserve other mapping properties', () => {
    const mappings: FieldMapping[] = [
      { fieldId: 'f1', profileKey: 'basic.lastName', value: '', confidence: 0.95, source: 'autocomplete', reasoning: 'test' },
    ]

    const resolved = resolveMappingValues(profile, mappings)
    expect(resolved[0].fieldId).toBe('f1')
    expect(resolved[0].confidence).toBe(0.95)
    expect(resolved[0].source).toBe('autocomplete')
    expect(resolved[0].reasoning).toBe('test')
  })

  it('should handle empty mappings array', () => {
    const resolved = resolveMappingValues(profile, [])
    expect(resolved).toHaveLength(0)
  })
})
