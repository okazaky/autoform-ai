// Claude API client for intelligent field mapping
// Privacy: Only sends profile key names, never values

import type { FormField, PageContext, FieldMapping } from '../types/mapping.ts'
import type { UserCorrection } from '../types/cache.ts'

export interface ClaudeApiConfig {
  readonly apiKey: string
  readonly model?: string
}

export interface MapFieldsRequest {
  readonly fields: readonly FormField[]
  readonly pageContext: PageContext
  readonly profileKeys: readonly string[]
  readonly corrections?: readonly UserCorrection[]
}

export interface MapFieldsResponseItem {
  readonly fieldId: string
  readonly profileKey: string
  readonly confidence: number
  readonly reasoning: string
}

export interface ExtractProfileResult {
  readonly [key: string]: string
}

export interface ClaudeApiClient {
  readonly mapFields: (request: MapFieldsRequest) => Promise<readonly FieldMapping[]>
  readonly extractProfile: (text: string) => Promise<ExtractProfileResult>
}

const TIMEOUT_MS = 10_000
const MAX_RETRIES = 1
const API_URL = 'https://api.anthropic.com/v1/messages'

function selectModel(unmatchedCount: number, configModel?: string): string {
  if (configModel) return configModel
  return unmatchedCount <= 5 ? 'claude-haiku-4-5-20251001' : 'claude-sonnet-4-6'
}

function buildPrompt(request: MapFieldsRequest): string {
  const fieldsDescription = request.fields.map((f) => ({
    id: f.id,
    name: f.name,
    type: f.type,
    label: f.label,
    placeholder: f.placeholder,
    autocomplete: f.autocomplete,
  }))

  const correctionContext = request.corrections && request.corrections.length > 0
    ? `\n\nUser has previously corrected these mappings on this form:\n${JSON.stringify(
        request.corrections.map((c) => ({
          fieldId: c.fieldId,
          original: c.originalProfileKey,
          corrected: c.correctedProfileKey,
        })),
      )}\nPlease respect these corrections.`
    : ''

  return `You are a form field mapper for an auto-fill extension. Given form fields and available profile keys, determine which profile key each field should be filled with.

Page context:
- URL: ${request.pageContext.url}
- Title: ${request.pageContext.title}
- Headings: ${request.pageContext.headings.join(', ')}

Available profile keys (dot-notation paths):
${request.profileKeys.join('\n')}

Form fields to map:
${JSON.stringify(fieldsDescription, null, 2)}
${correctionContext}

Respond ONLY with a JSON array. Each element:
{"fieldId": "...", "profileKey": "...", "confidence": 0.0-1.0, "reasoning": "..."}

Rules:
- Only map fields you are confident about (confidence >= 0.5)
- If a field doesn't match any profile key, omit it
- Use the exact profile key paths provided
- Consider Japanese form labels and field names`
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

export function createClaudeApiClient(config: ClaudeApiConfig): ClaudeApiClient {
  return {
    async mapFields(request: MapFieldsRequest): Promise<readonly FieldMapping[]> {
      const model = selectModel(request.fields.length, config.model)
      const prompt = buildPrompt(request)

      const body = {
        model,
        max_tokens: 2048,
        messages: [{ role: 'user', content: prompt }],
      }

      let lastError: Error | null = null

      for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
        try {
          const response = await fetchWithTimeout(
            API_URL,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-api-key': config.apiKey,
                'anthropic-version': '2023-06-01',
              },
              body: JSON.stringify(body),
            },
            TIMEOUT_MS,
          )

          if (!response.ok) {
            throw new Error(`Claude API error: ${response.status} ${response.statusText}`)
          }

          const data = await response.json()
          const content = data.content?.[0]?.text
          if (!content) {
            throw new Error('Empty response from Claude API')
          }

          // Parse the JSON array from the response
          const jsonMatch = content.match(/\[[\s\S]*\]/)
          if (!jsonMatch) {
            throw new Error('No JSON array found in Claude API response')
          }

          const items: MapFieldsResponseItem[] = JSON.parse(jsonMatch[0])

          return items
            .filter((item) => item.confidence >= 0.5)
            .map((item) => ({
              fieldId: item.fieldId,
              profileKey: item.profileKey,
              value: '', // value resolved locally
              confidence: item.confidence,
              source: 'llm' as const,
              reasoning: item.reasoning,
            }))
        } catch (error) {
          lastError = error instanceof Error ? error : new Error(String(error))
          if (attempt < MAX_RETRIES) {
            continue
          }
        }
      }

      throw lastError ?? new Error('Claude API call failed')
    },

    async extractProfile(text: string): Promise<ExtractProfileResult> {
      const prompt = `You are a profile data extractor. Extract personal/business information from the following text and return it as a JSON object.

Use these exact dot-notation keys (only include keys where you find data):

Basic Info:
- basic.lastName (姓)
- basic.firstName (名)
- basic.lastNameKana (姓カナ)
- basic.firstNameKana (名カナ)
- basic.lastNameRomaji (姓ローマ字)
- basic.firstNameRomaji (名ローマ字)
- basic.email (メール)
- basic.emailSub (サブメール)
- basic.phone (電話番号)
- basic.phoneMobile (携帯番号)
- basic.birthday (生年月日 YYYY-MM-DD)
- basic.gender (性別)
- basic.nationality (国籍)

Address:
- address.postalCode (郵便番号)
- address.prefecture (都道府県)
- address.city (市区町村)
- address.town (町名・番地)
- address.building (建物名・部屋番号)
- address.country (国)

Work:
- work.company (会社名)
- work.department (部署)
- work.title (役職)
- work.companyPhone (会社電話番号)
- work.companyEmail (会社メール)
- work.industry (業種)

Financial:
- financial.bankAccount.bankName (銀行名)
- financial.bankAccount.branchName (支店名)
- financial.bankAccount.accountType (口座種別: 普通/当座/貯蓄)
- financial.bankAccount.accountNumber (口座番号)
- financial.bankAccount.accountHolder (口座名義)
- financial.corporateBankAccount.bankName (法人銀行名)
- financial.corporateBankAccount.branchName (法人支店名)
- financial.corporateBankAccount.accountType (法人口座種別)
- financial.corporateBankAccount.accountNumber (法人口座番号)
- financial.corporateBankAccount.accountHolder (法人口座名義)

Social:
- social.website (Webサイト)
- social.twitter (X/Twitter)
- social.facebook (Facebook)
- social.linkedin (LinkedIn)
- social.github (GitHub)
- social.instagram (Instagram)

Text to extract from:
---
${text.slice(0, 8000)}
---

Respond ONLY with a JSON object. Example: {"basic.lastName": "[REDACTED_LAST_NAME_JP]", "basic.firstName": "[REDACTED_FIRST_NAME_JP]", "basic.email": "[REDACTED_EMAIL]"}
Only include fields where data is clearly found. Do not guess or fabricate data.`

      const body = {
        model: 'claude-sonnet-4-6',
        max_tokens: 2048,
        messages: [{ role: 'user', content: prompt }],
      }

      const response = await fetchWithTimeout(
        API_URL,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': config.apiKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify(body),
        },
        30_000, // longer timeout for extraction
      )

      if (!response.ok) {
        throw new Error(`Claude API error: ${response.status} ${response.statusText}`)
      }

      const data = await response.json()
      const content = data.content?.[0]?.text
      if (!content) {
        throw new Error('Empty response from Claude API')
      }

      const jsonMatch = content.match(/\{[\s\S]*\}/)
      if (!jsonMatch) {
        throw new Error('No JSON object found in response')
      }

      return JSON.parse(jsonMatch[0]) as ExtractProfileResult
    },
  }
}
