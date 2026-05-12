// AutoForm AI - Content Script
// Orchestrates: form detection → analysis → messaging → preview → fill

import { detectForms } from './form-detector.ts'
import { analyzeDetectedForms, analyzePageContext, computeFormHash } from './form-analyzer.ts'
import { createFormObserver } from './mutation-observer.ts'
import { fillForm } from './form-filler.ts'
import { showPreview } from './overlay/index.ts'
import type { FieldMapping } from '../types/mapping.ts'
import type { AnalyzeFormResponse, MessageResponse } from '../types/messages.ts'

let lastFormHash: string | null = null

/**
 * Send message to background service worker.
 */
function sendToBackground<T>(message: unknown): Promise<T> {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response: MessageResponse<T>) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message))
        return
      }
      if (!response?.success) {
        reject(new Error(response?.error || 'Unknown error'))
        return
      }
      resolve(response.data as T)
    })
  })
}

/**
 * Main form detection and analysis pipeline.
 */
async function detectAndAnalyze(profileId?: string): Promise<void> {
  const detectedForms = detectForms()
  if (detectedForms.length === 0) return

  const fields = analyzeDetectedForms(detectedForms)
  if (fields.length === 0) return

  const formHash = await computeFormHash(fields)

  // Skip if form hasn't changed
  if (formHash === lastFormHash) return
  lastFormHash = formHash

  const pageContext = analyzePageContext()

  // Notify background about detected forms
  sendToBackground({
    type: 'FORMS_DETECTED',
    formCount: detectedForms.length,
    fieldCount: fields.length,
  }).catch(() => {
    // Silent - background may not be ready
  })

  // Request analysis from background
  try {
    const result = await sendToBackground<AnalyzeFormResponse>({
      type: 'ANALYZE_FORM',
      fields,
      pageContext,
      profileId,
    })

    if (result.mappings.length > 0) {
      showPreview(
        result.mappings,
        (selectedMappings) => executeFill(selectedMappings),
        () => { /* cancel - do nothing */ },
      )
    }
  } catch {
    // Analysis failed - likely locked or no profile
  }
}

/**
 * Execute the fill with selected mappings.
 */
function executeFill(mappings: readonly FieldMapping[]): void {
  fillForm(mappings)
}

// Listen for trigger from popup
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'TRIGGER_AUTOFILL') {
    detectAndAnalyze(message.profileId)
      .then(() => sendResponse({ success: true }))
      .catch((err) => sendResponse({ success: false, error: err.message }))
    return true
  }
  return false
})

// Set up MutationObserver for dynamic forms
const observer = createFormObserver({
  onFormsDetected: () => {
    detectAndAnalyze().catch(() => {
      // Silent failure on auto-detection
    })
  },
})

// Initialize on page load
function init(): void {
  observer.start()
  // Initial scan for forms already present on the page
  detectAndAnalyze().catch(() => {
    // Silent failure on initial scan
  })
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init)
} else {
  init()
}
