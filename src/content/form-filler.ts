// Form filler - executes auto-fill by setting values on DOM elements
// SPA-compatible: uses native setters + event dispatching for React/Vue/Angular

import type { FieldMapping } from '../types/mapping.ts'

export interface FillResult {
  readonly fieldId: string
  readonly success: boolean
  readonly error?: string
}

/**
 * Get the native value setter for an element, bypassing framework overrides.
 * This ensures React/Vue/Angular detect the value change.
 */
function getNativeSetter(
  el: HTMLElement,
): ((value: string) => void) | null {
  const prototype = el instanceof HTMLInputElement
    ? HTMLInputElement.prototype
    : el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : el instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : null

  if (!prototype) return null

  const descriptor = Object.getOwnPropertyDescriptor(prototype, 'value')
  if (descriptor?.set) {
    return (value: string) => descriptor.set!.call(el, value)
  }

  return null
}

/**
 * Dispatch input-related events to trigger framework change detection.
 */
function dispatchInputEvents(el: HTMLElement): void {
  el.dispatchEvent(new Event('focus', { bubbles: true }))
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
  el.dispatchEvent(new Event('blur', { bubbles: true }))
}

/**
 * Fill a text-like input or textarea.
 */
function fillTextInput(el: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  const nativeSetter = getNativeSetter(el)
  if (nativeSetter) {
    nativeSetter(value)
  } else {
    el.value = value
  }
  dispatchInputEvents(el)
}

/**
 * Fill a select element by matching value or text.
 */
function fillSelect(el: HTMLSelectElement, value: string): boolean {
  // Try matching by option value first
  for (let i = 0; i < el.options.length; i++) {
    if (el.options[i].value === value) {
      el.selectedIndex = i
      dispatchInputEvents(el)
      return true
    }
  }

  // Try matching by option text (case-insensitive)
  const lowerValue = value.toLowerCase()
  for (let i = 0; i < el.options.length; i++) {
    if (el.options[i].text.toLowerCase().includes(lowerValue)) {
      el.selectedIndex = i
      dispatchInputEvents(el)
      return true
    }
  }

  return false
}

/**
 * Fill a radio button group.
 */
function fillRadio(el: HTMLInputElement, value: string): boolean {
  const name = el.name
  if (!name) return false

  const form = el.form || document
  const radios = form.querySelectorAll<HTMLInputElement>(
    `input[type="radio"][name="${name}"]`,
  )

  const lowerValue = value.toLowerCase()
  for (const radio of radios) {
    if (
      radio.value.toLowerCase() === lowerValue ||
      findRadioLabel(radio).toLowerCase().includes(lowerValue)
    ) {
      radio.checked = true
      dispatchInputEvents(radio)
      return true
    }
  }

  return false
}

function findRadioLabel(radio: HTMLInputElement): string {
  if (radio.id) {
    const label = document.querySelector(`label[for="${radio.id}"]`)
    if (label?.textContent) return label.textContent.trim()
  }
  const parent = radio.closest('label')
  if (parent?.textContent) return parent.textContent.trim()
  return ''
}

/**
 * Fill a checkbox.
 */
function fillCheckbox(el: HTMLInputElement, value: string): void {
  const shouldCheck = ['true', '1', 'yes', 'on', 'checked'].includes(
    value.toLowerCase(),
  )
  if (el.checked !== shouldCheck) {
    el.checked = shouldCheck
    dispatchInputEvents(el)
  }
}

/**
 * Fill a single form field element with a value.
 */
export function fillField(element: HTMLElement, value: string): FillResult {
  const fieldId =
    element.id || element.getAttribute('data-af-id') || ''

  if (!value) {
    return { fieldId, success: true }
  }

  try {
    if (element instanceof HTMLInputElement) {
      const type = element.type.toLowerCase()

      if (type === 'radio') {
        const success = fillRadio(element, value)
        return { fieldId, success, error: success ? undefined : 'No matching radio option' }
      }

      if (type === 'checkbox') {
        fillCheckbox(element, value)
        return { fieldId, success: true }
      }

      // Text-like inputs (text, email, tel, url, date, number, etc.)
      fillTextInput(element, value)
      return { fieldId, success: true }
    }

    if (element instanceof HTMLSelectElement) {
      const success = fillSelect(element, value)
      return { fieldId, success, error: success ? undefined : 'No matching select option' }
    }

    if (element instanceof HTMLTextAreaElement) {
      fillTextInput(element, value)
      return { fieldId, success: true }
    }

    return { fieldId, success: false, error: 'Unsupported element type' }
  } catch (error) {
    return {
      fieldId,
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Fill multiple form fields using mappings.
 * Matches mappings to field elements by fieldId (id or data-af-id).
 */
export function fillForm(
  mappings: readonly FieldMapping[],
  root: Document | HTMLElement = document,
): readonly FillResult[] {
  return mappings.map((mapping) => {
    // CSS.escape may not be available in all environments
    const escapedId = typeof CSS !== 'undefined' && CSS.escape
      ? CSS.escape(mapping.fieldId)
      : mapping.fieldId.replace(/([^\w-])/g, '\\$1')

    const element =
      root.querySelector<HTMLElement>(`#${escapedId}`) ||
      root.querySelector<HTMLElement>(`[data-af-id="${mapping.fieldId}"]`)

    if (!element) {
      return {
        fieldId: mapping.fieldId,
        success: false,
        error: 'Element not found',
      }
    }

    return fillField(element, mapping.value)
  })
}
