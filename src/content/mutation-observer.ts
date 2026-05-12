// MutationObserver wrapper for dynamic form detection
// Debounced to handle SPA transitions and lazy-loaded forms

export interface FormObserverCallbacks {
  readonly onFormsDetected: () => void
}

export interface FormObserver {
  readonly start: () => void
  readonly stop: () => void
}

/**
 * Create a debounced MutationObserver that watches for form-related DOM changes.
 * Triggers callback when new input/select/textarea/form elements are added.
 */
export function createFormObserver(
  callbacks: FormObserverCallbacks,
  debounceMs: number = 500,
): FormObserver {
  let observer: MutationObserver | null = null
  let debounceTimer: ReturnType<typeof setTimeout> | null = null

  function clearDebounce(): void {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer)
      debounceTimer = null
    }
  }

  function scheduleCallback(): void {
    clearDebounce()
    debounceTimer = setTimeout(() => {
      callbacks.onFormsDetected()
    }, debounceMs)
  }

  function hasFormRelatedNodes(nodes: NodeList): boolean {
    for (const node of nodes) {
      if (!(node instanceof HTMLElement)) continue

      // Direct form element
      if (isFormRelated(node)) return true

      // Contains form elements
      if (node.querySelector?.('input, select, textarea, form')) return true
    }
    return false
  }

  function isFormRelated(el: HTMLElement): boolean {
    const tag = el.tagName?.toLowerCase()
    return tag === 'input' || tag === 'select' || tag === 'textarea' || tag === 'form'
  }

  function handleMutations(mutations: MutationRecord[]): void {
    for (const mutation of mutations) {
      if (mutation.type === 'childList' && hasFormRelatedNodes(mutation.addedNodes)) {
        scheduleCallback()
        return
      }

      // Attribute changes on form elements
      if (
        mutation.type === 'attributes' &&
        mutation.target instanceof HTMLElement &&
        isFormRelated(mutation.target)
      ) {
        scheduleCallback()
        return
      }
    }
  }

  return {
    start(): void {
      if (observer) return

      observer = new MutationObserver(handleMutations)
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['type', 'name', 'id', 'disabled', 'hidden'],
      })
    },

    stop(): void {
      clearDebounce()
      if (observer) {
        observer.disconnect()
        observer = null
      }
    },
  }
}
