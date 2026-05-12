// Form detection - finds all fillable form fields on the page
// Handles both <form>-wrapped and orphan fields

import type { FormFieldType } from '../types/mapping.ts'

export interface DetectedField {
  readonly element: HTMLElement
  readonly type: FormFieldType
  readonly formIndex: number // -1 for orphan fields
}

export interface DetectedForm {
  readonly formElement: HTMLFormElement | null
  readonly fields: readonly DetectedField[]
}

const FILLABLE_TYPES = new Set([
  'text', 'email', 'tel', 'number', 'url', 'date',
  'password', 'search', 'month', 'week', 'time',
  'datetime-local',
])

const EXCLUDED_TYPES = new Set([
  'hidden', 'submit', 'button', 'image', 'reset', 'file',
])

function isVisible(el: HTMLElement): boolean {
  // Check computed style for display/visibility
  try {
    const style = getComputedStyle(el)
    if (style.display === 'none' || style.visibility === 'hidden') {
      return false
    }
  } catch {
    // getComputedStyle may fail in non-browser environments
  }

  // Check for hidden attribute
  if (el.hidden) {
    return false
  }

  return true
}

function getFieldType(el: HTMLElement): FormFieldType | null {
  if (el instanceof HTMLSelectElement) {
    return 'select'
  }

  if (el instanceof HTMLTextAreaElement) {
    return 'textarea'
  }

  if (el instanceof HTMLInputElement) {
    const inputType = el.type.toLowerCase()

    if (EXCLUDED_TYPES.has(inputType)) {
      return null
    }

    if (inputType === 'radio') return 'radio'
    if (inputType === 'checkbox') return 'checkbox'

    if (FILLABLE_TYPES.has(inputType)) {
      return inputType as FormFieldType
    }

    // Default unknown input types to text
    return 'text'
  }

  return null
}

function assignFieldId(el: HTMLElement, index: number): void {
  if (!el.id) {
    el.setAttribute('data-af-id', `af-field-${index}`)
  }
}

function getFieldId(el: HTMLElement): string {
  return el.id || el.getAttribute('data-af-id') || ''
}

/**
 * Detect all fillable form fields within a root element.
 * Groups fields by their parent <form>, with orphan fields grouped separately.
 */
export function detectForms(root: Document | HTMLElement = document): readonly DetectedForm[] {
  const forms = root.querySelectorAll('form')
  const result: DetectedForm[] = []
  const processedElements = new Set<HTMLElement>()
  let fieldIndex = 0

  // Process fields within <form> elements
  forms.forEach((form, formIndex) => {
    const fields: DetectedField[] = []
    const elements = form.querySelectorAll('input, select, textarea')

    elements.forEach((el) => {
      const htmlEl = el as HTMLElement
      if (htmlEl instanceof HTMLInputElement && htmlEl.disabled) return
      if (htmlEl instanceof HTMLSelectElement && htmlEl.disabled) return
      if (htmlEl instanceof HTMLTextAreaElement && htmlEl.disabled) return

      const type = getFieldType(htmlEl)
      if (type === null) return
      if (!isVisible(htmlEl)) return

      assignFieldId(htmlEl, fieldIndex++)
      processedElements.add(htmlEl)
      fields.push({
        element: htmlEl,
        type,
        formIndex,
      })
    })

    if (fields.length > 0) {
      result.push({
        formElement: form,
        fields,
      })
    }
  })

  // Process orphan fields (outside any <form>)
  const allFields = root.querySelectorAll('input, select, textarea')
  const orphanFields: DetectedField[] = []

  allFields.forEach((el) => {
    const htmlEl = el as HTMLElement
    if (processedElements.has(htmlEl)) return
    if (htmlEl instanceof HTMLInputElement && htmlEl.disabled) return
    if (htmlEl instanceof HTMLSelectElement && htmlEl.disabled) return
    if (htmlEl instanceof HTMLTextAreaElement && htmlEl.disabled) return

    const type = getFieldType(htmlEl)
    if (type === null) return
    if (!isVisible(htmlEl)) return

    assignFieldId(htmlEl, fieldIndex++)
    orphanFields.push({
      element: htmlEl,
      type,
      formIndex: -1,
    })
  })

  if (orphanFields.length > 0) {
    result.push({
      formElement: null,
      fields: orphanFields,
    })
  }

  return result
}

/**
 * Get all detected field elements as a flat array.
 */
export function getAllFieldElements(
  forms: readonly DetectedForm[],
): readonly HTMLElement[] {
  return forms.flatMap((form) => form.fields.map((f) => f.element))
}

export { getFieldId, isVisible }
