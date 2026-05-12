// Claude API client tests with fetch mocking

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createClaudeApiClient } from '../../src/background/claude-api.ts'
import type { MapFieldsRequest } from '../../src/background/claude-api.ts'

const mockRequest: MapFieldsRequest = {
  fields: [
    {
      id: 'field1',
      name: 'custom-field',
      type: 'text',
      label: 'お気に入りの色',
      placeholder: '',
      autocomplete: '',
      required: false,
      surroundingText: '',
    },
  ],
  pageContext: {
    url: 'https://example.com/survey',
    title: 'Survey Form',
    headings: ['Please fill out the survey'],
    formAction: '/submit',
  },
  profileKeys: [
    'basic.lastName',
    'basic.firstName',
    'basic.email',
    'custom.favoriteColor',
  ],
}

describe('ClaudeApiClient', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it('should make API call and parse response', async () => {
    const mockResponse = {
      content: [
        {
          text: JSON.stringify([
            {
              fieldId: 'field1',
              profileKey: 'custom.favoriteColor',
              confidence: 0.75,
              reasoning: 'Label mentions favorite color',
            },
          ]),
        },
      ],
    }

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockResponse),
    })

    const client = createClaudeApiClient({ apiKey: 'DUMMY_API_KEY' })
    const result = await client.mapFields(mockRequest)

    expect(result).toHaveLength(1)
    expect(result[0].fieldId).toBe('field1')
    expect(result[0].profileKey).toBe('custom.favoriteColor')
    expect(result[0].source).toBe('llm')
    expect(result[0].value).toBe('')
  })

  it('should filter out low-confidence results', async () => {
    const mockResponse = {
      content: [
        {
          text: JSON.stringify([
            { fieldId: 'f1', profileKey: 'basic.lastName', confidence: 0.9, reasoning: 'high' },
            { fieldId: 'f2', profileKey: 'basic.email', confidence: 0.3, reasoning: 'low' },
          ]),
        },
      ],
    }

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockResponse),
    })

    const client = createClaudeApiClient({ apiKey: 'DUMMY_API_KEY' })
    const result = await client.mapFields(mockRequest)

    expect(result).toHaveLength(1)
    expect(result[0].fieldId).toBe('f1')
  })

  it('should use haiku for 5 or fewer fields', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ content: [{ text: '[]' }] }),
    })

    const client = createClaudeApiClient({ apiKey: 'DUMMY_API_KEY' })
    await client.mapFields(mockRequest)

    const fetchCall = vi.mocked(globalThis.fetch).mock.calls[0]
    const body = JSON.parse(fetchCall[1]?.body as string)
    expect(body.model).toBe('claude-haiku-4-5-20251001')
  })

  it('should use sonnet for more than 5 fields', async () => {
    const manyFields = {
      ...mockRequest,
      fields: Array.from({ length: 6 }, (_, i) => ({
        id: `f${i}`,
        name: `field${i}`,
        type: 'text' as const,
        label: `Field ${i}`,
        placeholder: '',
        autocomplete: '',
        required: false,
        surroundingText: '',
      })),
    }

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ content: [{ text: '[]' }] }),
    })

    const client = createClaudeApiClient({ apiKey: 'DUMMY_API_KEY' })
    await client.mapFields(manyFields)

    const fetchCall = vi.mocked(globalThis.fetch).mock.calls[0]
    const body = JSON.parse(fetchCall[1]?.body as string)
    expect(body.model).toBe('claude-sonnet-4-6')
  })

  it('should use configured model when provided', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ content: [{ text: '[]' }] }),
    })

    const client = createClaudeApiClient({ apiKey: 'DUMMY_API_KEY', model: 'custom-model' })
    await client.mapFields(mockRequest)

    const fetchCall = vi.mocked(globalThis.fetch).mock.calls[0]
    const body = JSON.parse(fetchCall[1]?.body as string)
    expect(body.model).toBe('custom-model')
  })

  it('should send correct headers', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ content: [{ text: '[]' }] }),
    })

    const client = createClaudeApiClient({ apiKey: 'DUMMY_API_KEY' })
    await client.mapFields(mockRequest)

    const fetchCall = vi.mocked(globalThis.fetch).mock.calls[0]
    const headers = fetchCall[1]?.headers as Record<string, string>
    expect(headers['x-api-key']).toBe('DUMMY_API_KEY')
    expect(headers['anthropic-version']).toBe('2023-06-01')
    expect(headers['Content-Type']).toBe('application/json')
  })

  it('should throw on API error response', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
    })

    const client = createClaudeApiClient({ apiKey: 'DUMMY_API_KEY_INVALID' })

    await expect(client.mapFields(mockRequest)).rejects.toThrow('Claude API error: 401')
  })

  it('should throw on empty response', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ content: [] }),
    })

    const client = createClaudeApiClient({ apiKey: 'DUMMY_API_KEY' })
    await expect(client.mapFields(mockRequest)).rejects.toThrow('Empty response')
  })

  it('should retry once on failure', async () => {
    globalThis.fetch = vi.fn()
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ content: [{ text: '[]' }] }),
      })

    const client = createClaudeApiClient({ apiKey: 'DUMMY_API_KEY' })
    const result = await client.mapFields(mockRequest)

    expect(result).toHaveLength(0)
    expect(vi.mocked(globalThis.fetch)).toHaveBeenCalledTimes(2)
  })

  it('should throw after exhausting retries', async () => {
    globalThis.fetch = vi.fn()
      .mockRejectedValue(new Error('Network error'))

    const client = createClaudeApiClient({ apiKey: 'DUMMY_API_KEY' })
    await expect(client.mapFields(mockRequest)).rejects.toThrow('Network error')
    expect(vi.mocked(globalThis.fetch)).toHaveBeenCalledTimes(2) // 1 + 1 retry
  })

  it('should include corrections in prompt when provided', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ content: [{ text: '[]' }] }),
    })

    const requestWithCorrections = {
      ...mockRequest,
      corrections: [
        {
          id: 'c1',
          domain: 'example.com',
          formHash: 'hash',
          fieldId: 'field1',
          originalProfileKey: 'basic.lastName',
          correctedProfileKey: 'basic.firstName',
          correctedValue: '',
          createdAt: '2024-01-01T00:00:00Z',
        },
      ],
    }

    const client = createClaudeApiClient({ apiKey: 'DUMMY_API_KEY' })
    await client.mapFields(requestWithCorrections)

    const fetchCall = vi.mocked(globalThis.fetch).mock.calls[0]
    const body = JSON.parse(fetchCall[1]?.body as string)
    expect(body.messages[0].content).toContain('corrected')
  })
})
