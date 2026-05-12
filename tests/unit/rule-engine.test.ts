import { describe, it, expect } from 'vitest'
import { matchField, matchFields } from '../../src/background/rule-engine.ts'
import type { FormField } from '../../src/types/mapping.ts'

function createField(overrides: Partial<FormField>): FormField {
  return {
    id: 'field-1',
    name: '',
    type: 'text',
    label: '',
    placeholder: '',
    autocomplete: '',
    required: false,
    surroundingText: '',
    ...overrides,
  }
}

describe('rule-engine', () => {
  describe('matchField - autocomplete (Stage 1)', () => {
    it('should match autocomplete="family-name" to basic.lastName', () => {
      const result = matchField(createField({ autocomplete: 'family-name' }))
      expect(result).toEqual({
        profileKey: 'basic.lastName',
        confidence: 0.95,
        source: 'autocomplete',
      })
    })

    it('should match autocomplete="given-name" to basic.firstName', () => {
      const result = matchField(createField({ autocomplete: 'given-name' }))
      expect(result).toEqual({
        profileKey: 'basic.firstName',
        confidence: 0.95,
        source: 'autocomplete',
      })
    })

    it('should match autocomplete="email" to basic.email', () => {
      const result = matchField(createField({ autocomplete: 'email' }))
      expect(result).toEqual({
        profileKey: 'basic.email',
        confidence: 0.95,
        source: 'autocomplete',
      })
    })

    it('should match autocomplete="tel" to basic.phone', () => {
      const result = matchField(createField({ autocomplete: 'tel' }))
      expect(result?.profileKey).toBe('basic.phone')
    })

    it('should match autocomplete="postal-code" to address.postalCode', () => {
      const result = matchField(createField({ autocomplete: 'postal-code' }))
      expect(result?.profileKey).toBe('address.postalCode')
    })

    it('should match autocomplete="organization" to work.company', () => {
      const result = matchField(createField({ autocomplete: 'organization' }))
      expect(result?.profileKey).toBe('work.company')
    })

    it('should match autocomplete="cc-number" to financial.creditCard.number', () => {
      const result = matchField(createField({ autocomplete: 'cc-number' }))
      expect(result?.profileKey).toBe('financial.creditCard.number')
    })

    it('should match autocomplete="name" to basic.lastName', () => {
      const result = matchField(createField({ autocomplete: 'name' }))
      expect(result).toEqual({ profileKey: 'basic.lastName', confidence: 0.95, source: 'autocomplete' })
    })

    it('should match autocomplete="tel-national" to basic.phone', () => {
      const result = matchField(createField({ autocomplete: 'tel-national' }))
      expect(result).toEqual({ profileKey: 'basic.phone', confidence: 0.95, source: 'autocomplete' })
    })

    it('should match autocomplete="bday" to basic.birthday', () => {
      const result = matchField(createField({ autocomplete: 'bday' }))
      expect(result).toEqual({ profileKey: 'basic.birthday', confidence: 0.95, source: 'autocomplete' })
    })

    it('should match autocomplete="sex" to basic.gender', () => {
      const result = matchField(createField({ autocomplete: 'sex' }))
      expect(result).toEqual({ profileKey: 'basic.gender', confidence: 0.95, source: 'autocomplete' })
    })

    it('should match autocomplete="address-level1" to address.prefecture', () => {
      const result = matchField(createField({ autocomplete: 'address-level1' }))
      expect(result).toEqual({ profileKey: 'address.prefecture', confidence: 0.95, source: 'autocomplete' })
    })

    it('should match autocomplete="address-level2" to address.city', () => {
      const result = matchField(createField({ autocomplete: 'address-level2' }))
      expect(result).toEqual({ profileKey: 'address.city', confidence: 0.95, source: 'autocomplete' })
    })

    it('should match autocomplete="street-address" to address.town', () => {
      const result = matchField(createField({ autocomplete: 'street-address' }))
      expect(result).toEqual({ profileKey: 'address.town', confidence: 0.95, source: 'autocomplete' })
    })

    it('should match autocomplete="address-line1" to address.addressLine1', () => {
      const result = matchField(createField({ autocomplete: 'address-line1' }))
      expect(result).toEqual({ profileKey: 'address.addressLine1', confidence: 0.95, source: 'autocomplete' })
    })

    it('should match autocomplete="address-line2" to address.addressLine2', () => {
      const result = matchField(createField({ autocomplete: 'address-line2' }))
      expect(result).toEqual({ profileKey: 'address.addressLine2', confidence: 0.95, source: 'autocomplete' })
    })

    it('should match autocomplete="country" to address.country', () => {
      const result = matchField(createField({ autocomplete: 'country' }))
      expect(result).toEqual({ profileKey: 'address.country', confidence: 0.95, source: 'autocomplete' })
    })

    it('should match autocomplete="country-name" to address.country', () => {
      const result = matchField(createField({ autocomplete: 'country-name' }))
      expect(result).toEqual({ profileKey: 'address.country', confidence: 0.95, source: 'autocomplete' })
    })

    it('should match autocomplete="organization-title" to work.title', () => {
      const result = matchField(createField({ autocomplete: 'organization-title' }))
      expect(result).toEqual({ profileKey: 'work.title', confidence: 0.95, source: 'autocomplete' })
    })

    it('should match autocomplete="cc-name" to financial.creditCard.name', () => {
      const result = matchField(createField({ autocomplete: 'cc-name' }))
      expect(result).toEqual({ profileKey: 'financial.creditCard.name', confidence: 0.95, source: 'autocomplete' })
    })

    it('should match autocomplete="cc-exp" to financial.creditCard.expiry', () => {
      const result = matchField(createField({ autocomplete: 'cc-exp' }))
      expect(result).toEqual({ profileKey: 'financial.creditCard.expiry', confidence: 0.95, source: 'autocomplete' })
    })

    it('should match autocomplete="url" to social.website', () => {
      const result = matchField(createField({ autocomplete: 'url' }))
      expect(result).toEqual({ profileKey: 'social.website', confidence: 0.95, source: 'autocomplete' })
    })

    it('should return null for unknown autocomplete value', () => {
      const result = matchField(createField({ autocomplete: 'unknown-value' }))
      expect(result).toBeNull()
    })
  })

  describe('matchField - name/id patterns (Stage 2)', () => {
    it('should match name="lastName" to basic.lastName', () => {
      const result = matchField(createField({ name: 'lastName' }))
      expect(result).toEqual({
        profileKey: 'basic.lastName',
        confidence: 0.8,
        source: 'name',
      })
    })

    it('should match name="first_name" to basic.firstName', () => {
      const result = matchField(createField({ name: 'first_name' }))
      expect(result).toEqual({
        profileKey: 'basic.firstName',
        confidence: 0.8,
        source: 'name',
      })
    })

    it('should match name="email" to basic.email', () => {
      const result = matchField(createField({ name: 'email' }))
      expect(result?.profileKey).toBe('basic.email')
      expect(result?.source).toBe('name')
    })

    it('should match name="kana_sei" to basic.lastNameKana', () => {
      const result = matchField(createField({ name: 'kana_sei' }))
      expect(result?.profileKey).toBe('basic.lastNameKana')
    })

    it('should match name="kana_mei" to basic.firstNameKana', () => {
      const result = matchField(createField({ name: 'kana_mei' }))
      expect(result?.profileKey).toBe('basic.firstNameKana')
    })

    it('should match name="shimei_kana_sei" to basic.lastNameKana', () => {
      const result = matchField(createField({ name: 'shimei_kana_sei' }))
      expect(result?.profileKey).toBe('basic.lastNameKana')
    })

    it('should match id="postal-code" to address.postalCode', () => {
      const result = matchField(createField({ id: 'postal-code', name: '' }))
      expect(result?.profileKey).toBe('address.postalCode')
    })

    it('should match name="company_name" to work.company', () => {
      const result = matchField(createField({ name: 'company_name' }))
      expect(result?.profileKey).toBe('work.company')
    })

    it('should match name="tel" to basic.phone', () => {
      const result = matchField(createField({ name: 'tel' }))
      expect(result?.profileKey).toBe('basic.phone')
    })

    it('should match name="mobile" to basic.phoneMobile', () => {
      const result = matchField(createField({ name: 'mobile' }))
      expect(result?.profileKey).toBe('basic.phoneMobile')
    })

    it('should match name="birthday" to basic.birthday', () => {
      const result = matchField(createField({ name: 'birthday' }))
      expect(result?.profileKey).toBe('basic.birthday')
    })
  })

  describe('matchField - label patterns (Stage 3)', () => {
    it('should match Japanese label "姓" to basic.lastName', () => {
      const result = matchField(createField({ label: '姓' }))
      expect(result?.profileKey).toBe('basic.lastName')
      expect(result?.source).toBe('label')
      expect(result?.confidence).toBe(0.7)
    })

    it('should match Japanese label "名" to basic.firstName', () => {
      const result = matchField(createField({ label: '名' }))
      expect(result?.profileKey).toBe('basic.firstName')
    })

    it('should match "お名前（姓）" to basic.lastName', () => {
      const result = matchField(createField({ label: 'お名前（姓）' }))
      expect(result?.profileKey).toBe('basic.lastName')
    })

    it('should match "メールアドレス" to basic.email', () => {
      const result = matchField(createField({ label: 'メールアドレス' }))
      expect(result?.profileKey).toBe('basic.email')
    })

    it('should match "電話番号" to basic.phone', () => {
      const result = matchField(createField({ label: '電話番号' }))
      expect(result?.profileKey).toBe('basic.phone')
    })

    it('should match "携帯電話" to basic.phoneMobile', () => {
      const result = matchField(createField({ label: '携帯電話' }))
      expect(result?.profileKey).toBe('basic.phoneMobile')
    })

    it('should match "郵便番号" to address.postalCode', () => {
      const result = matchField(createField({ label: '郵便番号' }))
      expect(result?.profileKey).toBe('address.postalCode')
    })

    it('should match "都道府県" to address.prefecture', () => {
      const result = matchField(createField({ label: '都道府県' }))
      expect(result?.profileKey).toBe('address.prefecture')
    })

    it('should match "市区町村" to address.city', () => {
      const result = matchField(createField({ label: '市区町村' }))
      expect(result?.profileKey).toBe('address.city')
    })

    it('should match "生年月日" to basic.birthday', () => {
      const result = matchField(createField({ label: '生年月日' }))
      expect(result?.profileKey).toBe('basic.birthday')
    })

    it('should match "性別" to basic.gender', () => {
      const result = matchField(createField({ label: '性別' }))
      expect(result?.profileKey).toBe('basic.gender')
    })

    it('should match English label "Last Name" to basic.lastName', () => {
      const result = matchField(createField({ label: 'Last Name' }))
      expect(result?.profileKey).toBe('basic.lastName')
    })

    it('should match English label "Email Address" to basic.email', () => {
      const result = matchField(createField({ label: 'Email Address' }))
      expect(result?.profileKey).toBe('basic.email')
    })

    it('should match "フリガナ（姓）" to basic.lastNameKana', () => {
      const result = matchField(createField({ label: 'フリガナ（姓）' }))
      expect(result?.profileKey).toBe('basic.lastNameKana')
    })

    it('should match "姓（フリガナ）" to basic.lastNameKana', () => {
      const result = matchField(createField({ label: '姓（フリガナ）' }))
      expect(result?.profileKey).toBe('basic.lastNameKana')
    })
  })

  describe('matchField - priority', () => {
    it('should prefer autocomplete over name attribute', () => {
      const result = matchField(
        createField({
          autocomplete: 'email',
          name: 'phone',
        }),
      )
      expect(result?.profileKey).toBe('basic.email')
      expect(result?.source).toBe('autocomplete')
    })

    it('should prefer name over label', () => {
      const result = matchField(
        createField({
          name: 'email',
          label: '電話番号',
        }),
      )
      expect(result?.profileKey).toBe('basic.email')
      expect(result?.source).toBe('name')
    })

    it('should return null when no match found', () => {
      const result = matchField(
        createField({
          id: 'random-id',
          name: 'random-name',
          label: 'Random Label',
        }),
      )
      expect(result).toBeNull()
    })
  })

  describe('matchField - edge cases', () => {
    it('should handle empty fields array', () => {
      const mappings = matchFields([])
      expect(mappings).toHaveLength(0)
    })

    it('should handle field with both id and name empty', () => {
      const result = matchField(createField({ id: '', name: '', label: '' }))
      expect(result).toBeNull()
    })

    it('should handle label with leading/trailing whitespace', () => {
      const result = matchField(createField({ label: '  姓  ' }))
      expect(result?.profileKey).toBe('basic.lastName')
    })
  })

  describe('matchFields', () => {
    it('should match multiple fields', () => {
      const fields: FormField[] = [
        createField({ id: 'f1', autocomplete: 'family-name' }),
        createField({ id: 'f2', autocomplete: 'given-name' }),
        createField({ id: 'f3', autocomplete: 'email' }),
        createField({ id: 'f4', name: 'random', label: 'something' }),
      ]

      const mappings = matchFields(fields)
      expect(mappings).toHaveLength(3)
      expect(mappings[0]?.fieldId).toBe('f1')
      expect(mappings[0]?.profileKey).toBe('basic.lastName')
      expect(mappings[1]?.fieldId).toBe('f2')
      expect(mappings[1]?.profileKey).toBe('basic.firstName')
      expect(mappings[2]?.fieldId).toBe('f3')
      expect(mappings[2]?.profileKey).toBe('basic.email')
    })

    it('should return empty array when no fields match', () => {
      const fields: FormField[] = [
        createField({ id: 'f1', name: 'xyz', label: 'ABC' }),
      ]
      const mappings = matchFields(fields)
      expect(mappings).toHaveLength(0)
    })

    it('should handle mixed matching strategies', () => {
      const fields: FormField[] = [
        createField({ id: 'f1', autocomplete: 'email' }),
        createField({ id: 'f2', name: 'lastName' }),
        createField({ id: 'f3', label: '郵便番号' }),
      ]

      const mappings = matchFields(fields)
      expect(mappings).toHaveLength(3)
      expect(mappings[0]?.source).toBe('autocomplete')
      expect(mappings[1]?.source).toBe('name')
      expect(mappings[2]?.source).toBe('label')
    })
  })
})
