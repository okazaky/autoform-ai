// Chrome storage wrapper with type safety
// Abstracts chrome.storage.local for easier testing

export interface StorageAPI {
  get<T>(key: string): Promise<T | undefined>
  set<T>(key: string, value: T): Promise<void>
  remove(key: string): Promise<void>
  getAll(): Promise<Record<string, unknown>>
}

export function createChromeStorage(): StorageAPI {
  return {
    async get<T>(key: string): Promise<T | undefined> {
      const result = await chrome.storage.local.get(key)
      return result[key] as T | undefined
    },

    async set<T>(key: string, value: T): Promise<void> {
      await chrome.storage.local.set({ [key]: value })
    },

    async remove(key: string): Promise<void> {
      await chrome.storage.local.remove(key)
    },

    async getAll(): Promise<Record<string, unknown>> {
      return chrome.storage.local.get(null)
    },
  }
}

export function createMemoryStorage(): StorageAPI {
  let store: Record<string, unknown> = {}

  return {
    async get<T>(key: string): Promise<T | undefined> {
      return store[key] as T | undefined
    },

    async set<T>(key: string, value: T): Promise<void> {
      store = { ...store, [key]: value }
    },

    async remove(key: string): Promise<void> {
      store = Object.fromEntries(
        Object.entries(store).filter(([entryKey]) => entryKey !== key),
      )
    },

    async getAll(): Promise<Record<string, unknown>> {
      return { ...store }
    },
  }
}
