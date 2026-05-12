// Form field analysis - extracts FormField metadata from DOM elements
// Handles label detection via: for attribute, wrapping label, aria-label, placeholder

import type { FormField, FormFieldType, PageContext, SelectOption } from '../types/mapping.ts'
import { getFieldId } from './form-detector.ts'
import type { DetectedForm } from './form-detector.ts'

/**
 * Find the label text for an element using multiple strategies:
 * 1. <label for="id"> matching
 * 2. Wrapping <label> element
 * 3. aria-label attribute
 * 4. aria-labelledby reference
 * 5. placeholder as fallback
 */
function findLabel(el: HTMLElement): string {
  // Strategy 1: <label for="id">
  if (el.id) {
    const label = document.querySelector(`label[for="${el.id}"]`)
    if (label?.textContent) {
      return label.textContent.trim()
    }
  }

  // Strategy 2: Wrapping <label>
  const parentLabel = el.closest('label')
  if (parentLabel) {
    // Get text content excluding the input element itself
    const clone = parentLabel.cloneNode(true) as HTMLElement
    const inputs = clone.querySelectorAll('input, select, textarea')
    inputs.forEach((input) => input.remove())
    const text = clone.textContent?.trim()
    if (text) return text
  }

  // Strategy 3: aria-label
  const ariaLabel = el.getAttribute('aria-label')
  if (ariaLabel) return ariaLabel.trim()

  // Strategy 4: aria-labelledby
  const labelledBy = el.getAttribute('aria-labelledby')
  if (labelledBy) {
    const labelEl = document.getElementById(labelledBy)
    if (labelEl?.textContent) {
      return labelEl.textContent.trim()
    }
  }

  // Strategy 5: placeholder
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    if (el.placeholder) return el.placeholder.trim()
  }

  return ''
}

/**
 * Extract select options from a <select> element.
 */
function getSelectOptions(el: HTMLSelectElement): readonly SelectOption[] {
  return Array.from(el.options)
    .filter((opt) => opt.value !== '')
    .map((opt) => ({
      value: opt.value,
      label: opt.textContent?.trim() || opt.value,
    }))
}

/**
 * Get surrounding text context for a field.
 * Looks at nearby elements for contextual clues.
 */
function getSurroundingText(el: HTMLElement): string {
  const texts: string[] = []

  // Check parent's text content (limited)
  const parent = el.parentElement
  if (parent) {
    const parentText = parent.textContent?.trim() || ''
    if (parentText.length <= 200) {
      texts.push(parentText)
    }
  }

  // Check previous sibling
  const prev = el.previousElementSibling
  if (prev?.textContent) {
    texts.push(prev.textContent.trim())
  }

  return texts.join(' ').slice(0, 300)
}

/**
 * Analyze a single form field element and extract structured metadata.
 */
export function analyzeField(element: HTMLElement): FormField {
  const id = getFieldId(element)
  const label = findLabel(element)

  if (element instanceof HTMLInputElement) {
    const type = (element.type.toLowerCase() || 'text') as FormFieldType
    return {
      id,
      name: element.name || '',
      type: type === 'radio' ? 'radio' : type === 'checkbox' ? 'checkbox' : type as FormFieldType,
      label,
      placeholder: element.placeholder || '',
      autocomplete: element.autocomplete || '',
      required: element.required,
      surroundingText: getSurroundingText(element),
    }
  }

  if (element instanceof HTMLSelectElement) {
    return {
      id,
      name: element.name || '',
      type: 'select',
      label,
      placeholder: '',
      autocomplete: element.autocomplete || '',
      required: element.required,
      options: getSelectOptions(element),
      surroundingText: getSurroundingText(element),
    }
  }

  if (element instanceof HTMLTextAreaElement) {
    return {
      id,
      name: element.name || '',
      type: 'textarea',
      label,
      placeholder: element.placeholder || '',
      autocomplete: element.autocomplete || '',
      required: element.required,
      surroundingText: getSurroundingText(element),
    }
  }

  // Fallback for unknown elements
  return {
    id,
    name: element.getAttribute('name') || '',
    type: 'text',
    label,
    placeholder: element.getAttribute('placeholder') || '',
    autocomplete: element.getAttribute('autocomplete') || '',
    required: element.hasAttribute('required'),
    surroundingText: getSurroundingText(element),
  }
}

/**
 * Analyze all fields from detected forms.
 */
export function analyzeDetectedForms(
  detectedForms: readonly DetectedForm[],
): readonly FormField[] {
  return detectedForms.flatMap((form) =>
    form.fields.map((f) => analyzeField(f.element)),
  )
}

/**
 * Extract page context for the current page.
 */
export function analyzePageContext(): PageContext {
  const headings: string[] = []
  const headingEls = document.querySelectorAll('h1, h2, h3')
  headingEls.forEach((el) => {
    const text = el.textContent?.trim()
    if (text) headings.push(text)
  })

  // Find form action
  const form = document.querySelector('form')
  const formAction = form?.action || ''

  return {
    url: window.location.href,
    title: document.title,
    headings,
    formAction,
  }
}

/**
 * Compute a hash of form structure for caching.
 * Uses field IDs, names, types, and labels to create a stable fingerprint.
 */
export async function computeFormHash(
  fields: readonly FormField[],
): Promise<string> {
  const structure = fields.map((f) => ({
    name: f.name,
    type: f.type,
    label: f.label,
    autocomplete: f.autocomplete,
  }))

  const data = JSON.stringify(structure)
  const encoder = new TextEncoder()
  const buffer = await crypto.subtle.digest('SHA-256', encoder.encode(data))
  const hashArray = Array.from(new Uint8Array(buffer))
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
}
