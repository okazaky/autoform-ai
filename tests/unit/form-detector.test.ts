// Form detector tests - exercises the actual module in jsdom environment
// @vitest-environment jsdom

import { describe, it, expect, beforeEach } from 'vitest'
import { detectForms, getAllFieldElements, getFieldId } from '../../src/content/form-detector.ts'

describe('detectForms', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('should detect fields within a form', () => {
    document.body.innerHTML = `
      <form>
        <input type="text" name="name" />
        <input type="email" name="email" />
      </form>
    `

    const forms = detectForms(document)
    expect(forms).toHaveLength(1)
    expect(forms[0].fields).toHaveLength(2)
    expect(forms[0].formElement).not.toBeNull()
  })

  it('should detect orphan fields outside forms', () => {
    document.body.innerHTML = `
      <div>
        <input type="text" name="orphan" />
      </div>
    `

    const forms = detectForms(document)
    expect(forms).toHaveLength(1)
    expect(forms[0].formElement).toBeNull()
    expect(forms[0].fields).toHaveLength(1)
  })

  it('should exclude hidden inputs', () => {
    document.body.innerHTML = `
      <form>
        <input type="text" name="visible" />
        <input type="hidden" name="csrf" value="csrf_value" />
      </form>
    `

    const forms = detectForms(document)
    expect(forms[0].fields).toHaveLength(1)
  })

  it('should exclude submit buttons', () => {
    document.body.innerHTML = `
      <form>
        <input type="text" name="name" />
        <input type="submit" value="Send" />
      </form>
    `

    const forms = detectForms(document)
    expect(forms[0].fields).toHaveLength(1)
  })

  it('should exclude disabled fields', () => {
    document.body.innerHTML = `
      <form>
        <input type="text" name="enabled" />
        <input type="text" name="disabled" disabled />
      </form>
    `

    const forms = detectForms(document)
    expect(forms[0].fields).toHaveLength(1)
  })

  it('should detect select elements', () => {
    document.body.innerHTML = `
      <form>
        <select name="country">
          <option value="jp">Japan</option>
        </select>
      </form>
    `

    const forms = detectForms(document)
    expect(forms[0].fields).toHaveLength(1)
    expect(forms[0].fields[0].type).toBe('select')
  })

  it('should detect textarea elements', () => {
    document.body.innerHTML = `
      <form>
        <textarea name="message"></textarea>
      </form>
    `

    const forms = detectForms(document)
    expect(forms[0].fields).toHaveLength(1)
    expect(forms[0].fields[0].type).toBe('textarea')
  })

  it('should detect radio buttons', () => {
    document.body.innerHTML = `
      <form>
        <input type="radio" name="gender" value="male" />
        <input type="radio" name="gender" value="female" />
      </form>
    `

    const forms = detectForms(document)
    expect(forms[0].fields).toHaveLength(2)
    expect(forms[0].fields[0].type).toBe('radio')
  })

  it('should detect checkboxes', () => {
    document.body.innerHTML = `
      <form>
        <input type="checkbox" name="agree" />
      </form>
    `

    const forms = detectForms(document)
    expect(forms[0].fields).toHaveLength(1)
    expect(forms[0].fields[0].type).toBe('checkbox')
  })

  it('should handle multiple forms', () => {
    document.body.innerHTML = `
      <form id="form1"><input type="text" name="f1" /></form>
      <form id="form2"><input type="email" name="f2" /></form>
    `

    const forms = detectForms(document)
    expect(forms).toHaveLength(2)
  })

  it('should assign data-af-id to fields without id', () => {
    document.body.innerHTML = `
      <form>
        <input type="text" name="noId" />
      </form>
    `

    const forms = detectForms(document)
    const field = forms[0].fields[0].element
    expect(field.getAttribute('data-af-id')).toMatch(/^af-field-\d+$/)
  })

  it('should not override existing id', () => {
    document.body.innerHTML = `
      <form>
        <input type="text" id="existing" name="withId" />
      </form>
    `

    const forms = detectForms(document)
    const field = forms[0].fields[0].element
    expect(field.id).toBe('existing')
    expect(field.getAttribute('data-af-id')).toBeNull()
  })

  it('should return empty for no forms/fields', () => {
    document.body.innerHTML = '<div>No forms here</div>'
    const forms = detectForms(document)
    expect(forms).toHaveLength(0)
  })

  it('should exclude file inputs', () => {
    document.body.innerHTML = `
      <form>
        <input type="text" name="name" />
        <input type="file" name="upload" />
      </form>
    `

    const forms = detectForms(document)
    expect(forms[0].fields).toHaveLength(1)
  })

  it('should handle forms with both form-wrapped and orphan fields', () => {
    document.body.innerHTML = `
      <form>
        <input type="text" name="formField" />
      </form>
      <input type="email" name="orphanField" />
    `

    const forms = detectForms(document)
    expect(forms).toHaveLength(2) // 1 form + 1 orphan group
  })
})

describe('getAllFieldElements', () => {
  it('should flatten all field elements', () => {
    document.body.innerHTML = `
      <form>
        <input type="text" name="f1" />
        <input type="email" name="f2" />
      </form>
      <input type="tel" name="f3" />
    `

    const forms = detectForms(document)
    const elements = getAllFieldElements(forms)
    expect(elements).toHaveLength(3)
  })
})

describe('getFieldId', () => {
  it('should return element id when present', () => {
    const input = document.createElement('input')
    input.id = 'test-id'
    expect(getFieldId(input)).toBe('test-id')
  })

  it('should return data-af-id when no id', () => {
    const input = document.createElement('input')
    input.setAttribute('data-af-id', 'af-field-0')
    expect(getFieldId(input)).toBe('af-field-0')
  })

  it('should return empty string when no id at all', () => {
    const input = document.createElement('input')
    expect(getFieldId(input)).toBe('')
  })
})
