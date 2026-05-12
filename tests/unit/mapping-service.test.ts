// Mapping service tests

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createMappingService } from '../../src/background/mapping-service.ts'
import { createCacheManager } from '../../src/background/cache-manager.ts'
import { createMemoryStorage } from '../../src/background/storage.ts'
import type { Profile } from '../../src/types/profile.ts'
import type { FormField, PageContext } from '../../src/types/mapping.ts'
import { createEmptyField } from '../../src/types/profile.ts'
import type { ClaudeApiClient } from '../../src/background/claude-api.ts'

function createTestProfile(): Profile {
  return {
    id: 'p1',
    name: 'Test',
    isDefault: true,
    domainBindings: [],
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
    basic: {
      lastName: createEmptyField('REDACTED_LAST'),
      firstName: createEmptyField('REDACTED_FIRST'),
      lastNameKana: createEmptyField('サトウ'),
      firstNameKana: createEmptyField('ハナコ'),
      lastNameRomaji: createEmptyField('REDACTED_LAST'),
      firstNameRomaji: createEmptyField('REDACTED_FIRST'),
      email: createEmptyField('[REDACTED_EMAIL]'),
      emailSub: createEmptyField(''),
      phone: createEmptyField('[REDACTED_PHONE]'),
      phoneMobile: createEmptyField(''),
      birthday: createEmptyField(''),
      gender: createEmptyField(''),
      nationality: createEmptyField(''),
    },
    address: {
      postalCode: createEmptyField('150-0001'),
      prefecture: createEmptyField('東京都'),
      city: createEmptyField('[REDACTED_CITY]'),
      town: createEmptyField(''),
      building: createEmptyField(''),
      addressLine1: createEmptyField(''),
      addressLine2: createEmptyField(''),
      state: createEmptyField(''),
      country: createEmptyField(''),
    },
    work: {
      company: createEmptyField(''),
      department: createEmptyField(''),
      title: createEmptyField(''),
      companyPhone: createEmptyField(''),
      companyEmail: createEmptyField(''),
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
      website: createEmptyField(''),
      twitter: createEmptyField(''),
      facebook: createEmptyField(''),
      linkedin: createEmptyField(''),
      github: createEmptyField(''),
      instagram: createEmptyField(''),
    },
    custom: {},
  }
}

const pageContext: PageContext = {
  url: 'https://example.com/form',
  title: 'Test Form',
  headings: ['Registration'],
  formAction: '/submit',
}

describe('MappingService', () => {
  let storage: ReturnType<typeof createMemoryStorage>
  let cacheManager: ReturnType<typeof createCacheManager>

  beforeEach(() => {
    storage = createMemoryStorage()
    cacheManager = createCacheManager(storage)
  })

  it('should match fields using rule engine', async () => {
    const service = createMappingService({
      claudeApi: null,
      cacheManager,
      storage,
    })

    const fields: FormField[] = [
      { id: 'f1', name: 'lastName', type: 'text', label: '', placeholder: '', autocomplete: 'family-name', required: false, surroundingText: '' },
      { id: 'f2', name: 'email', type: 'email', label: '', placeholder: '', autocomplete: 'email', required: false, surroundingText: '' },
    ]

    const profile = createTestProfile()
    const result = await service.analyzeAndMap(fields, pageContext, 'hash1', profile)

    expect(result.mappings).toHaveLength(2)
    expect(result.mappings[0].profileKey).toBe('basic.lastName')
    expect(result.mappings[0].value).toBe('REDACTED_LAST')
    expect(result.mappings[1].profileKey).toBe('basic.email')
    expect(result.mappings[1].value).toBe('[REDACTED_EMAIL]')
    expect(result.cached).toBe(false)
  })

  it('should return cached results on second call', async () => {
    const service = createMappingService({
      claudeApi: null,
      cacheManager,
      storage,
    })

    const fields: FormField[] = [
      { id: 'f1', name: '', type: 'text', label: '', placeholder: '', autocomplete: 'family-name', required: false, surroundingText: '' },
    ]

    const profile = createTestProfile()
    await service.analyzeAndMap(fields, pageContext, 'hash2', profile)
    const result2 = await service.analyzeAndMap(fields, pageContext, 'hash2', profile)

    expect(result2.cached).toBe(true)
    expect(result2.mappings[0].value).toBe('REDACTED_LAST')
  })

  it('should call LLM for unmatched fields', async () => {
    const mockClaudeApi: ClaudeApiClient = {
      mapFields: vi.fn().mockResolvedValue([
        { fieldId: 'f2', profileKey: 'basic.firstName', value: '', confidence: 0.85, source: 'llm' },
      ]),
    }

    const service = createMappingService({
      claudeApi: mockClaudeApi,
      cacheManager,
      storage,
    })

    const fields: FormField[] = [
      { id: 'f1', name: '', type: 'text', label: '', placeholder: '', autocomplete: 'family-name', required: false, surroundingText: '' },
      { id: 'f2', name: 'custom_name', type: 'text', label: 'Your Name', placeholder: '', autocomplete: '', required: false, surroundingText: '' },
    ]

    const profile = createTestProfile()
    const result = await service.analyzeAndMap(fields, pageContext, 'hash3', profile)

    expect(mockClaudeApi.mapFields).toHaveBeenCalledOnce()
    // f1 matched by rules, f2 should have been sent to LLM
    const llmCall = vi.mocked(mockClaudeApi.mapFields).mock.calls[0][0]
    expect(llmCall.fields).toHaveLength(1)
    expect(llmCall.fields[0].id).toBe('f2')

    // Both mappings should be in result
    expect(result.mappings.length).toBeGreaterThanOrEqual(2)
  })

  it('should handle LLM failure gracefully', async () => {
    const mockClaudeApi: ClaudeApiClient = {
      mapFields: vi.fn().mockRejectedValue(new Error('API error')),
    }

    const service = createMappingService({
      claudeApi: mockClaudeApi,
      cacheManager,
      storage,
    })

    const fields: FormField[] = [
      { id: 'f1', name: '', type: 'text', label: '', placeholder: '', autocomplete: 'email', required: false, surroundingText: '' },
      { id: 'f2', name: 'unknown', type: 'text', label: 'Something', placeholder: '', autocomplete: '', required: false, surroundingText: '' },
    ]

    const profile = createTestProfile()
    const result = await service.analyzeAndMap(fields, pageContext, 'hash4', profile)

    // Should still return rule-matched fields
    expect(result.mappings.length).toBeGreaterThanOrEqual(1)
    expect(result.mappings[0].profileKey).toBe('basic.email')
  })

  it('should apply user corrections', async () => {
    const service = createMappingService({
      claudeApi: null,
      cacheManager,
      storage,
    })

    // Add a correction
    await cacheManager.addCorrection({
      id: 'c1',
      domain: 'example.com',
      formHash: 'hash5',
      fieldId: 'f1',
      originalProfileKey: 'basic.lastName',
      correctedProfileKey: 'basic.firstName',
      correctedValue: '',
      createdAt: new Date().toISOString(),
    })

    const fields: FormField[] = [
      { id: 'f1', name: '', type: 'text', label: '', placeholder: '', autocomplete: 'family-name', required: false, surroundingText: '' },
    ]

    const profile = createTestProfile()
    const result = await service.analyzeAndMap(fields, pageContext, 'hash5', profile)

    expect(result.mappings[0].profileKey).toBe('basic.firstName')
    expect(result.mappings[0].value).toBe('REDACTED_FIRST')
  })

  it('should work with no Claude API configured', async () => {
    const service = createMappingService({
      claudeApi: null,
      cacheManager,
      storage,
    })

    const fields: FormField[] = [
      { id: 'f1', name: '', type: 'text', label: '', placeholder: '', autocomplete: 'postal-code', required: false, surroundingText: '' },
    ]

    const profile = createTestProfile()
    const result = await service.analyzeAndMap(fields, pageContext, 'hash6', profile)

    expect(result.mappings).toHaveLength(1)
    expect(result.mappings[0].value).toBe('150-0001')
  })
})
