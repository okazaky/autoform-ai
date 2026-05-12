// Form analyzer tests - exercises the actual module in jsdom environment
// @vitest-environment jsdom

import { describe, it, expect, beforeEach } from 'vitest'
import { analyzeField, analyzePageContext, computeFormHash, analyzeDetectedForms } from '../../src/content/form-analyzer.ts'
import { detectForms } from '../../src/content/form-detector.ts'

describe('analyzeField', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('should analyze text input', () => {
    const input = document.createElement('input')
    input.type = 'text'
    input.id = 'name-field'
    input.name = 'full_name'
    input.placeholder = 'Enter name'
    input.autocomplete = 'name'
    input.required = true
    document.body.appendChild(input)

    const field = analyzeField(input)
    expect(field.id).toBe('name-field')
    expect(field.name).toBe('full_name')
    expect(field.type).toBe('text')
    expect(field.placeholder).toBe('Enter name')
    expect(field.autocomplete).toBe('name')
    expect(field.required).toBe(true)
  })

  it('should analyze email input', () => {
    const input = document.createElement('input')
    input.type = 'email'
    input.name = 'email'
    document.body.appendChild(input)

    const field = analyzeField(input)
    expect(field.type).toBe('email')
  })

  it('should find label by for attribute', () => {
    document.body.innerHTML = `
      <label for="email-input">Email Address</label>
      <input type="email" id="email-input" name="email" />
    `

    const input = document.getElementById('email-input') as HTMLInputElement
    const field = analyzeField(input)
    expect(field.label).toBe('Email Address')
  })

  it('should find label by wrapping label', () => {
    document.body.innerHTML = `
      <label>Phone Number <input type="tel" name="phone" /></label>
    `

    const input = document.querySelector('input') as HTMLInputElement
    const field = analyzeField(input)
    expect(field.label).toBe('Phone Number')
  })

  it('should use aria-label', () => {
    const input = document.createElement('input')
    input.type = 'text'
    input.setAttribute('aria-label', 'Postal Code')
    document.body.appendChild(input)

    const field = analyzeField(input)
    expect(field.label).toBe('Postal Code')
  })

  it('should use aria-labelledby', () => {
    document.body.innerHTML = `
      <span id="addr-label">Address</span>
      <input type="text" aria-labelledby="addr-label" name="address" />
    `

    const input = document.querySelector('input') as HTMLInputElement
    const field = analyzeField(input)
    expect(field.label).toBe('Address')
  })

  it('should fallback to placeholder for label', () => {
    const input = document.createElement('input')
    input.type = 'text'
    input.placeholder = 'Your Name'
    document.body.appendChild(input)

    const field = analyzeField(input)
    expect(field.label).toBe('Your Name')
  })

  it('should analyze select element with options', () => {
    document.body.innerHTML = `
      <select name="prefecture">
        <option value="">--</option>
        <option value="tokyo">東京都</option>
        <option value="osaka">大阪府</option>
      </select>
    `

    const select = document.querySelector('select') as HTMLSelectElement
    const field = analyzeField(select)
    expect(field.type).toBe('select')
    expect(field.options).toHaveLength(2) // excludes empty value
    expect(field.options![0].value).toBe('tokyo')
    expect(field.options![0].label).toBe('東京都')
  })

  it('should analyze textarea', () => {
    const textarea = document.createElement('textarea')
    textarea.name = 'message'
    textarea.placeholder = 'Enter your message'
    textarea.required = true
    document.body.appendChild(textarea)

    const field = analyzeField(textarea)
    expect(field.type).toBe('textarea')
    expect(field.name).toBe('message')
    expect(field.placeholder).toBe('Enter your message')
    expect(field.required).toBe(true)
  })

  it('should handle input with no attributes', () => {
    const input = document.createElement('input')
    document.body.appendChild(input)

    const field = analyzeField(input)
    expect(field.name).toBe('')
    expect(field.label).toBe('')
    expect(field.placeholder).toBe('')
  })
})

describe('analyzeDetectedForms', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('should analyze all fields from detected forms', () => {
    document.body.innerHTML = `
      <form>
        <input type="text" name="name" autocomplete="name" />
        <input type="email" name="email" autocomplete="email" />
      </form>
    `

    const detected = detectForms(document)
    const fields = analyzeDetectedForms(detected)

    expect(fields).toHaveLength(2)
    expect(fields[0].name).toBe('name')
    expect(fields[1].name).toBe('email')
  })
})

describe('analyzePageContext', () => {
  it('should extract page context', () => {
    document.title = 'Registration Form'
    document.body.innerHTML = `
      <h1>Sign Up</h1>
      <h2>Personal Info</h2>
      <form action="/register"></form>
    `

    const context = analyzePageContext()
    expect(context.title).toBe('Registration Form')
    expect(context.headings).toContain('Sign Up')
    expect(context.headings).toContain('Personal Info')
  })

  it('should handle missing headings', () => {
    document.body.innerHTML = '<div>No headings</div>'
    const context = analyzePageContext()
    expect(context.headings).toHaveLength(0)
  })
})

describe('computeFormHash', () => {
  it('should produce consistent hash for same fields', async () => {
    const fields = [
      { id: 'f1', name: 'email', type: 'email' as const, label: 'Email', placeholder: '', autocomplete: 'email', required: true, surroundingText: '' },
    ]

    const hash1 = await computeFormHash(fields)
    const hash2 = await computeFormHash(fields)
    expect(hash1).toBe(hash2)
  })

  it('should produce different hash for different fields', async () => {
    const fields1 = [
      { id: 'f1', name: 'email', type: 'email' as const, label: 'Email', placeholder: '', autocomplete: 'email', required: true, surroundingText: '' },
    ]
    const fields2 = [
      { id: 'f1', name: 'phone', type: 'tel' as const, label: 'Phone', placeholder: '', autocomplete: 'tel', required: true, surroundingText: '' },
    ]

    const hash1 = await computeFormHash(fields1)
    const hash2 = await computeFormHash(fields2)
    expect(hash1).not.toBe(hash2)
  })

  it('should produce a hex string', async () => {
    const fields = [
      { id: 'f1', name: 'test', type: 'text' as const, label: '', placeholder: '', autocomplete: '', required: false, surroundingText: '' },
    ]

    const hash = await computeFormHash(fields)
    expect(hash).toMatch(/^[0-9a-f]{64}$/)
  })
})
