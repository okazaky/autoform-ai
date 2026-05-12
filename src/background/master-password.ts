// Master password management
// Handles setup, unlock/lock, key lifecycle
// Per requirements §3.1

import { deriveKey, hashPassword, encryptWithPassword, decryptWithPassword } from './crypto.ts'
import type { StorageAPI } from './storage.ts'
import type { EncryptedData } from './crypto.ts'

const STORAGE_KEY_HASH = 'masterPasswordHash'
const STORAGE_KEY_SALT = 'masterPasswordSalt'
const STORAGE_KEY_VERIFY = 'masterPasswordVerify'
const AUTO_LOCK_MS = 15 * 60 * 1000 // 15 minutes

interface MasterPasswordState {
  key: CryptoKey | null
  autoLockTimer: ReturnType<typeof setTimeout> | null
}

export interface MasterPasswordManager {
  setupMasterPassword(password: string): Promise<void>
  unlock(password: string): Promise<boolean>
  lock(): void
  isLocked(): boolean
  isSetup(): Promise<boolean>
  getKey(): CryptoKey
  changeMasterPassword(currentPassword: string, newPassword: string): Promise<boolean>
  resetAutoLockTimer(): void
}

const VERIFY_PHRASE = 'autoform-ai-verify'

export function createMasterPasswordManager(
  storage: StorageAPI,
): MasterPasswordManager {
  const state: MasterPasswordState = {
    key: null,
    autoLockTimer: null,
  }

  function clearAutoLockTimer(): void {
    if (state.autoLockTimer !== null) {
      clearTimeout(state.autoLockTimer)
      state.autoLockTimer = null
    }
  }

  function startAutoLockTimer(manager: MasterPasswordManager): void {
    clearAutoLockTimer()
    state.autoLockTimer = setTimeout(() => {
      manager.lock()
    }, AUTO_LOCK_MS)
  }

  const manager: MasterPasswordManager = {
    async setupMasterPassword(password: string): Promise<void> {
      const hash = await hashPassword(password)
      await storage.set(STORAGE_KEY_HASH, hash)

      const encrypted = await encryptWithPassword(VERIFY_PHRASE, password)
      await storage.set(STORAGE_KEY_VERIFY, encrypted)

      const salt = crypto.getRandomValues(new Uint8Array(16))
      const saltBase64 = btoa(String.fromCharCode(...salt))
      await storage.set(STORAGE_KEY_SALT, saltBase64)

      state.key = await deriveKey(password, salt)
      startAutoLockTimer(manager)
    },

    async unlock(password: string): Promise<boolean> {
      const storedHash = await storage.get<string>(STORAGE_KEY_HASH)
      if (!storedHash) {
        return false
      }

      const hash = await hashPassword(password)
      if (hash !== storedHash) {
        return false
      }

      const verifyData = await storage.get<EncryptedData>(STORAGE_KEY_VERIFY)
      if (verifyData) {
        try {
          const decrypted = await decryptWithPassword(verifyData, password)
          if (decrypted !== VERIFY_PHRASE) {
            return false
          }
        } catch {
          return false
        }
      }

      const saltBase64 = await storage.get<string>(STORAGE_KEY_SALT)
      if (!saltBase64) {
        return false
      }

      const saltBinary = atob(saltBase64)
      const salt = new Uint8Array(saltBinary.length)
      for (let i = 0; i < saltBinary.length; i++) {
        salt[i] = saltBinary.charCodeAt(i)
      }

      state.key = await deriveKey(password, salt)
      startAutoLockTimer(manager)
      return true
    },

    lock(): void {
      state.key = null
      clearAutoLockTimer()
    },

    isLocked(): boolean {
      return state.key === null
    },

    async isSetup(): Promise<boolean> {
      const hash = await storage.get<string>(STORAGE_KEY_HASH)
      return hash !== undefined
    },

    getKey(): CryptoKey {
      if (state.key === null) {
        throw new Error('Master password is locked. Call unlock() first.')
      }
      return state.key
    },

    async changeMasterPassword(
      currentPassword: string,
      newPassword: string,
    ): Promise<boolean> {
      const unlocked = await manager.unlock(currentPassword)
      if (!unlocked) {
        return false
      }

      manager.lock()
      await manager.setupMasterPassword(newPassword)
      return true
    },

    resetAutoLockTimer(): void {
      if (state.key !== null) {
        startAutoLockTimer(manager)
      }
    },
  }

  return manager
}
