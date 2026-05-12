// Form filler tests - exercises the actual module in jsdom environment
// @vitest-environment jsdom

import { describe, it, expect, beforeEach } from 'vitest'
import { fillField, fillForm } from '../../src/content/form-filler.ts'
import type { FieldMapping } from '../../src/types/mapping.ts'

describe('fillField', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('should fill text input', () => {
    const input = document.createElement('input')
    input.type = 'text'
    input.id = 'name'
    document.body.appendChild(input)

    const result = fillField(input, 'REDACTED_LAST')
    expect(result.success).toBe(true)
    expect(input.value).toBe('REDACTED_LAST')
  })

  it('should fill email input', () => {
    const input = document.createElement('input')
    input.type = 'email'
    input.id = 'email'
    document.body.appendChild(input)

    const result = fillField(input, '[REDACTED_EMAIL]')
    expect(result.success).toBe(true)
    expect(input.value).toBe('[REDACTED_EMAIL]')
  })

  it('should fill tel input', () => {
    const input = document.createElement('input')
    input.type = 'tel'
    input.id = 'phone'
    document.body.appendChild(input)

    const result = fillField(input, '[REDACTED_MOBILE]')
    expect(result.success).toBe(true)
    expect(input.value).toBe('[REDACTED_MOBILE]')
  })

  it('should fill textarea', () => {
    const textarea = document.createElement('textarea')
    textarea.id = 'msg'
    document.body.appendChild(textarea)

    const result = fillField(textarea, 'Hello World')
    expect(result.success).toBe(true)
    expect(textarea.value).toBe('Hello World')
  })

  it('should fill select by value', () => {
    document.body.innerHTML = `
      <select id="pref">
        <option value="">--</option>
        <option value="tokyo">東京都</option>
        <option value="osaka">大阪府</option>
      </select>
    `
    const select = document.getElementById('pref') as HTMLSelectElement

    const result = fillField(select, 'osaka')
    expect(result.success).toBe(true)
    expect(select.value).toBe('osaka')
  })

  it('should fill select by text match', () => {
    document.body.innerHTML = `
      <select id="pref">
        <option value="13">東京都</option>
        <option value="27">大阪府</option>
      </select>
    `
    const select = document.getElementById('pref') as HTMLSelectElement

    const result = fillField(select, '東京')
    expect(result.success).toBe(true)
    expect(select.value).toBe('13')
  })

  it('should return error when no select option matches', () => {
    document.body.innerHTML = `
      <select id="pref">
        <option value="tokyo">東京都</option>
      </select>
    `
    const select = document.getElementById('pref') as HTMLSelectElement

    const result = fillField(select, 'nonexistent')
    expect(result.success).toBe(false)
    expect(result.error).toContain('No matching select option')
  })

  it('should fill radio button', () => {
    document.body.innerHTML = `
      <form>
        <input type="radio" id="r1" name="gender" value="male" />
        <input type="radio" id="r2" name="gender" value="female" />
      </form>
    `
    const radio = document.getElementById('r1') as HTMLInputElement

    const result = fillField(radio, 'male')
    expect(result.success).toBe(true)
    expect((document.querySelector('input[value="male"]') as HTMLInputElement).checked).toBe(true)
  })

  it('should return error when no radio option matches', () => {
    document.body.innerHTML = `
      <form>
        <input type="radio" id="r1" name="gender" value="male" />
      </form>
    `
    const radio = document.getElementById('r1') as HTMLInputElement

    const result = fillField(radio, 'other')
    expect(result.success).toBe(false)
  })

  it('should check checkbox for true', () => {
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.id = 'agree'
    document.body.appendChild(input)

    const result = fillField(input, 'true')
    expect(result.success).toBe(true)
    expect(input.checked).toBe(true)
  })

  it('should uncheck checkbox for false', () => {
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.id = 'agree'
    input.checked = true
    document.body.appendChild(input)

    const result = fillField(input, 'false')
    expect(result.success).toBe(true)
    expect(input.checked).toBe(false)
  })

  it('should succeed with empty value (no-op)', () => {
    const input = document.createElement('input')
    input.type = 'text'
    input.id = 'name'
    document.body.appendChild(input)

    const result = fillField(input, '')
    expect(result.success).toBe(true)
  })

  it('should return fieldId from id attribute', () => {
    const input = document.createElement('input')
    input.type = 'text'
    input.id = 'my-field'
    document.body.appendChild(input)

    const result = fillField(input, 'test')
    expect(result.fieldId).toBe('my-field')
  })

  it('should return fieldId from data-af-id', () => {
    const input = document.createElement('input')
    input.type = 'text'
    input.setAttribute('data-af-id', 'af-field-0')
    document.body.appendChild(input)

    const result = fillField(input, 'test')
    expect(result.fieldId).toBe('af-field-0')
  })

  it('should dispatch input events', () => {
    const input = document.createElement('input')
    input.type = 'text'
    input.id = 'test'
    document.body.appendChild(input)

    const events: string[] = []
    input.addEventListener('focus', () => events.push('focus'))
    input.addEventListener('input', () => events.push('input'))
    input.addEventListener('change', () => events.push('change'))
    input.addEventListener('blur', () => events.push('blur'))

    fillField(input, 'hello')

    expect(events).toContain('focus')
    expect(events).toContain('input')
    expect(events).toContain('change')
    expect(events).toContain('blur')
  })

  it('should fill date input', () => {
    const input = document.createElement('input')
    input.type = 'date'
    input.id = 'bday'
    document.body.appendChild(input)

    const result = fillField(input, '1990-01-15')
    expect(result.success).toBe(true)
    expect(input.value).toBe('1990-01-15')
  })

  it('should fill url input', () => {
    const input = document.createElement('input')
    input.type = 'url'
    input.id = 'website'
    document.body.appendChild(input)

    const result = fillField(input, 'https://example.com')
    expect(result.success).toBe(true)
    expect(input.value).toBe('https://example.com')
  })

  it('should fill radio by label text', () => {
    document.body.innerHTML = `
      <form>
        <label for="r1">Male</label>
        <input type="radio" id="r1" name="gender" value="m" />
        <label for="r2">Female</label>
        <input type="radio" id="r2" name="gender" value="f" />
      </form>
    `
    const radio = document.getElementById('r1') as HTMLInputElement

    const result = fillField(radio, 'Male')
    expect(result.success).toBe(true)
  })
})

describe('fillForm', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('should fill multiple fields', () => {
    document.body.innerHTML = `
      <input type="text" id="name" />
      <input type="email" id="email" />
    `

    const mappings: FieldMapping[] = [
      { fieldId: 'name', profileKey: 'basic.lastName', value: 'REDACTED_LAST', confidence: 0.95, source: 'autocomplete' },
      { fieldId: 'email', profileKey: 'basic.email', value: '[REDACTED_EMAIL]', confidence: 0.8, source: 'name' },
    ]

    const results = fillForm(mappings, document)

    expect(results).toHaveLength(2)
    expect(results[0].success).toBe(true)
    expect(results[1].success).toBe(true)
    expect((document.getElementById('name') as HTMLInputElement).value).toBe('REDACTED_LAST')
    expect((document.getElementById('email') as HTMLInputElement).value).toBe('[REDACTED_EMAIL]')
  })

  it('should return error for missing elements', () => {
    const mappings: FieldMapping[] = [
      { fieldId: 'nonexistent', profileKey: 'basic.email', value: 'test', confidence: 0.9, source: 'name' },
    ]

    const results = fillForm(mappings, document)
    expect(results[0].success).toBe(false)
    expect(results[0].error).toContain('Element not found')
  })

  it('should find elements by data-af-id', () => {
    document.body.innerHTML = `
      <input type="text" data-af-id="af-field-0" />
    `

    const mappings: FieldMapping[] = [
      { fieldId: 'af-field-0', profileKey: 'basic.lastName', value: 'REDACTED_LAST', confidence: 0.7, source: 'label' },
    ]

    const results = fillForm(mappings, document)
    expect(results[0].success).toBe(true)
  })
})
