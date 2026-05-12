// Mutation observer tests - exercises the actual module in jsdom environment
// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createFormObserver } from '../../src/content/mutation-observer.ts'

describe('createFormObserver', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('should create observer with start and stop methods', () => {
    const observer = createFormObserver({ onFormsDetected: vi.fn() })
    expect(observer.start).toBeInstanceOf(Function)
    expect(observer.stop).toBeInstanceOf(Function)
  })

  it('should not call callback before debounce period', async () => {
    const callback = vi.fn()
    const observer = createFormObserver({ onFormsDetected: callback }, 500)
    observer.start()

    // Add a form element to trigger mutation
    const input = document.createElement('input')
    document.body.appendChild(input)

    // Wait for mutation observer microtask
    await vi.advanceTimersByTimeAsync(100)

    expect(callback).not.toHaveBeenCalled()
    observer.stop()
  })

  it('should call callback after debounce period', async () => {
    const callback = vi.fn()
    const observer = createFormObserver({ onFormsDetected: callback }, 100)
    observer.start()

    const input = document.createElement('input')
    document.body.appendChild(input)

    await vi.advanceTimersByTimeAsync(200)
    expect(callback).toHaveBeenCalled()
    observer.stop()
  })

  it('should stop cleanly', () => {
    const callback = vi.fn()
    const observer = createFormObserver({ onFormsDetected: callback })
    observer.start()
    observer.stop()
    // No error
  })

  it('should not throw when starting twice', () => {
    const observer = createFormObserver({ onFormsDetected: vi.fn() })
    observer.start()
    observer.start() // Should not throw
    observer.stop()
  })

  it('should not trigger on non-form elements', async () => {
    const callback = vi.fn()
    const observer = createFormObserver({ onFormsDetected: callback }, 100)
    observer.start()

    const div = document.createElement('div')
    div.textContent = 'Just a div'
    document.body.appendChild(div)

    await vi.advanceTimersByTimeAsync(200)
    expect(callback).not.toHaveBeenCalled()
    observer.stop()
  })

  it('should trigger when form element is added', async () => {
    const callback = vi.fn()
    const observer = createFormObserver({ onFormsDetected: callback }, 100)
    observer.start()

    const form = document.createElement('form')
    document.body.appendChild(form)

    await vi.advanceTimersByTimeAsync(200)
    expect(callback).toHaveBeenCalled()
    observer.stop()
  })

  it('should trigger when div containing input is added', async () => {
    const callback = vi.fn()
    const observer = createFormObserver({ onFormsDetected: callback }, 100)
    observer.start()

    const div = document.createElement('div')
    const input = document.createElement('input')
    div.appendChild(input)
    document.body.appendChild(div)

    await vi.advanceTimersByTimeAsync(200)
    expect(callback).toHaveBeenCalled()
    observer.stop()
  })

  it('should not call callback after stop', async () => {
    const callback = vi.fn()
    const observer = createFormObserver({ onFormsDetected: callback }, 100)
    observer.start()

    const input = document.createElement('input')
    document.body.appendChild(input)

    observer.stop()
    await vi.advanceTimersByTimeAsync(200)
    expect(callback).not.toHaveBeenCalled()
  })
})
