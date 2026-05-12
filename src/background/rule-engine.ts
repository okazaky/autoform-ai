// Rule-based field matching engine
// 3-stage matching: autocomplete → name/id → label
// Per requirements §4.3

import type { FormField, FieldMapping, MatchSource } from '../types/mapping.ts'

interface MatchResult {
  readonly profileKey: string
  readonly confidence: number
  readonly source: MatchSource
}

// Stage 1: autocomplete attribute → profile key mapping
const AUTOCOMPLETE_MAP: Readonly<Record<string, string>> = {
  'family-name': 'basic.lastName',
  'given-name': 'basic.firstName',
  'name': 'basic.lastName', // full name fallback
  'email': 'basic.email',
  'tel': 'basic.phone',
  'tel-national': 'basic.phone',
  'tel-local': 'basic.phone',
  'bday': 'basic.birthday',
  'bday-year': 'basic.birthday',
  'bday-month': 'basic.birthday',
  'bday-day': 'basic.birthday',
  'sex': 'basic.gender',
  'postal-code': 'address.postalCode',
  'address-level1': 'address.prefecture',
  'address-level2': 'address.city',
  'street-address': 'address.town',
  'address-line1': 'address.addressLine1',
  'address-line2': 'address.addressLine2',
  'country': 'address.country',
  'country-name': 'address.country',
  'organization': 'work.company',
  'organization-title': 'work.title',
  'cc-name': 'financial.creditCard.name',
  'cc-number': 'financial.creditCard.number',
  'cc-exp': 'financial.creditCard.expiry',
  'url': 'social.website',
}

// Stage 2: name/id attribute regex patterns
interface NamePattern {
  readonly pattern: RegExp
  readonly profileKey: string
}

const NAME_PATTERNS: readonly NamePattern[] = [
  // Basic info
  { pattern: /(?:last|family|sei|姓)[-_]?name/i, profileKey: 'basic.lastName' },
  { pattern: /(?:first|given|mei|名)[-_]?name/i, profileKey: 'basic.firstName' },
  { pattern: /(?:kana|カナ|ｶﾅ)[-_]?(?:sei|last|family|姓)/i, profileKey: 'basic.lastNameKana' },
  { pattern: /(?:kana|カナ|ｶﾅ)[-_]?(?:mei|first|given|名)/i, profileKey: 'basic.firstNameKana' },
  { pattern: /(?:sei|last|family|姓)[-_]?(?:kana|カナ|ｶﾅ)/i, profileKey: 'basic.lastNameKana' },
  { pattern: /(?:mei|first|given|名)[-_]?(?:kana|カナ|ｶﾅ)/i, profileKey: 'basic.firstNameKana' },
  { pattern: /(?:shimei|氏名)[-_]?(?:kana|カナ)[-_]?(?:sei|姓)/i, profileKey: 'basic.lastNameKana' },
  { pattern: /(?:shimei|氏名)[-_]?(?:kana|カナ)[-_]?(?:mei|名)/i, profileKey: 'basic.firstNameKana' },
  { pattern: /^e[-_]?mail$/i, profileKey: 'basic.email' },
  { pattern: /mail[-_]?addr/i, profileKey: 'basic.email' },
  { pattern: /^(?:tel|phone)$/i, profileKey: 'basic.phone' },
  { pattern: /(?:mobile|keitai|携帯)/i, profileKey: 'basic.phoneMobile' },
  { pattern: /(?:birth|生年月日|seinengappi)/i, profileKey: 'basic.birthday' },
  { pattern: /(?:gender|sex|性別|seibetsu)/i, profileKey: 'basic.gender' },

  // Address
  { pattern: /(?:zip|postal|郵便)[-_]?(?:code|番号)?/i, profileKey: 'address.postalCode' },
  { pattern: /(?:pref|都道府県|todofuken)/i, profileKey: 'address.prefecture' },
  { pattern: /(?:city|市区町村|shikuchoson)/i, profileKey: 'address.city' },
  { pattern: /(?:town|addr|番地|banchi|choban)/i, profileKey: 'address.town' },
  { pattern: /(?:building|bldg|建物|tatemono|mansion)/i, profileKey: 'address.building' },

  // Work
  { pattern: /(?:company|corp|会社|kaisha|organization)/i, profileKey: 'work.company' },
  { pattern: /(?:dept|department|部署|busho)/i, profileKey: 'work.department' },
  { pattern: /(?:title|position|役職|yakushoku)/i, profileKey: 'work.title' },
]

// Stage 3: label text patterns (Japanese-aware)
interface LabelPattern {
  readonly pattern: RegExp
  readonly profileKey: string
}

const LABEL_PATTERNS: readonly LabelPattern[] = [
  // Japanese labels
  { pattern: /^(?:お?名前|氏名).*(?:姓|せい|セイ)/i, profileKey: 'basic.lastName' },
  { pattern: /^(?:お?名前|氏名).*(?:名|めい|メイ)/i, profileKey: 'basic.firstName' },
  { pattern: /^姓$/i, profileKey: 'basic.lastName' },
  { pattern: /^名$/i, profileKey: 'basic.firstName' },
  { pattern: /(?:姓|せい|セイ).*(?:フリガナ|ふりがな|カナ|かな)/i, profileKey: 'basic.lastNameKana' },
  { pattern: /(?:名|めい|メイ).*(?:フリガナ|ふりがな|カナ|かな)/i, profileKey: 'basic.firstNameKana' },
  { pattern: /(?:フリガナ|ふりがな|カナ|かな).*(?:姓|せい|セイ)/i, profileKey: 'basic.lastNameKana' },
  { pattern: /(?:フリガナ|ふりがな|カナ|かな).*(?:名|めい|メイ)/i, profileKey: 'basic.firstNameKana' },
  { pattern: /^(?:メール|Eメール|メールアドレス|email)/i, profileKey: 'basic.email' },
  { pattern: /^(?:電話|TEL|電話番号)/i, profileKey: 'basic.phone' },
  { pattern: /^(?:携帯|携帯電話|携帯番号)/i, profileKey: 'basic.phoneMobile' },
  { pattern: /^(?:生年月日|誕生日)/i, profileKey: 'basic.birthday' },
  { pattern: /^(?:性別)/i, profileKey: 'basic.gender' },

  // Address labels
  { pattern: /^(?:郵便番号|〒)/i, profileKey: 'address.postalCode' },
  { pattern: /^(?:都道府県)/i, profileKey: 'address.prefecture' },
  { pattern: /^(?:市区町村)/i, profileKey: 'address.city' },
  { pattern: /^(?:番地|町名|丁目)/i, profileKey: 'address.town' },
  { pattern: /^(?:建物名?|マンション名?|部屋番号)/i, profileKey: 'address.building' },

  // English labels
  { pattern: /^(?:last\s*name|family\s*name|surname)/i, profileKey: 'basic.lastName' },
  { pattern: /^(?:first\s*name|given\s*name)/i, profileKey: 'basic.firstName' },
  { pattern: /^(?:email\s*address|e-mail)/i, profileKey: 'basic.email' },
  { pattern: /^(?:phone\s*number|telephone)/i, profileKey: 'basic.phone' },
  { pattern: /^(?:date\s*of\s*birth|birthday)/i, profileKey: 'basic.birthday' },
  { pattern: /^(?:zip\s*code|postal\s*code)/i, profileKey: 'address.postalCode' },
  { pattern: /^(?:state|province)/i, profileKey: 'address.state' },
  { pattern: /^(?:city|town)/i, profileKey: 'address.city' },
  { pattern: /^(?:company|organization)/i, profileKey: 'work.company' },
]

function matchByAutocomplete(field: FormField): MatchResult | null {
  if (!field.autocomplete) {
    return null
  }

  const profileKey = AUTOCOMPLETE_MAP[field.autocomplete]
  if (!profileKey) {
    return null
  }

  return {
    profileKey,
    confidence: 0.95,
    source: 'autocomplete',
  }
}

function matchByName(field: FormField): MatchResult | null {
  const target = field.name || field.id
  if (!target) {
    return null
  }

  for (const { pattern, profileKey } of NAME_PATTERNS) {
    if (pattern.test(target)) {
      return {
        profileKey,
        confidence: 0.8,
        source: 'name',
      }
    }
  }

  return null
}

function matchByLabel(field: FormField): MatchResult | null {
  const target = field.label.trim()
  if (!target) {
    return null
  }

  for (const { pattern, profileKey } of LABEL_PATTERNS) {
    if (pattern.test(target)) {
      return {
        profileKey,
        confidence: 0.7,
        source: 'label',
      }
    }
  }

  return null
}

export function matchField(field: FormField): MatchResult | null {
  // Priority: autocomplete > name/id > label
  return matchByAutocomplete(field) ?? matchByName(field) ?? matchByLabel(field)
}

export function matchFields(fields: readonly FormField[]): readonly FieldMapping[] {
  const mappings: FieldMapping[] = []

  for (const field of fields) {
    const result = matchField(field)
    if (result) {
      mappings.push({
        fieldId: field.id,
        profileKey: result.profileKey,
        value: '', // value is filled by profile lookup
        confidence: result.confidence,
        source: result.source,
      })
    }
  }

  return mappings
}

// Exported for testing
export { AUTOCOMPLETE_MAP, NAME_PATTERNS, LABEL_PATTERNS }
