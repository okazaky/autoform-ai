// Shadow DOM overlay mount for preview panel
// Isolates extension styles from the host page

import { createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import PreviewPanel from './PreviewPanel.tsx'
import type { FieldMapping } from '../../types/mapping.ts'

const HOST_ID = 'autoform-ai-overlay'

let shadowRoot: ShadowRoot | null = null
let reactRoot: Root | null = null

function getOrCreateHost(): ShadowRoot {
  if (shadowRoot) return shadowRoot

  const host = document.createElement('div')
  host.id = HOST_ID
  host.style.cssText = 'all: initial; position: fixed; z-index: 2147483647;'
  document.body.appendChild(host)

  shadowRoot = host.attachShadow({ mode: 'closed' })

  const container = document.createElement('div')
  container.id = 'autoform-root'
  shadowRoot.appendChild(container)

  reactRoot = createRoot(container)
  return shadowRoot
}

/**
 * Show the preview panel with the given mappings.
 */
export function showPreview(
  mappings: readonly FieldMapping[],
  onConfirm: (selected: readonly FieldMapping[]) => void,
  onCancel: () => void,
): void {
  getOrCreateHost()

  reactRoot?.render(
    createElement(PreviewPanel, {
      mappings,
      onConfirm: (selected) => {
        hidePreview()
        onConfirm(selected)
      },
      onCancel: () => {
        hidePreview()
        onCancel()
      },
    }),
  )
}

/**
 * Hide and unmount the preview panel.
 */
export function hidePreview(): void {
  if (reactRoot) {
    reactRoot.render(null)
  }

  const host = document.getElementById(HOST_ID)
  if (host) {
    host.remove()
    shadowRoot = null
    reactRoot = null
  }
}
