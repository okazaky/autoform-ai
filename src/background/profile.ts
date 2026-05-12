// Profile CRUD operations with encrypted storage
// All data is encrypted before storage and decrypted on read

import type { Profile } from '../types/profile.ts'
import { encrypt, decrypt } from './crypto.ts'
import type { EncryptedData } from './crypto.ts'
import type { StorageAPI } from './storage.ts'
import type { MasterPasswordManager } from './master-password.ts'

const PROFILES_KEY = 'profiles'
const DEFAULT_PROFILE_KEY = 'defaultProfileId'

export interface ProfileManager {
  createProfile(profile: Profile): Promise<Profile>
  getProfile(id: string): Promise<Profile | null>
  updateProfile(id: string, updates: Partial<Profile>): Promise<Profile>
  deleteProfile(id: string): Promise<void>
  listProfiles(): Promise<ReadonlyArray<{ id: string; name: string; isDefault: boolean }>>
  setDefaultProfile(id: string): Promise<void>
  getProfileForDomain(domain: string): Promise<Profile | null>
}

interface ProfileIndex {
  readonly id: string
  readonly name: string
  readonly isDefault: boolean
  readonly domainBindings: readonly string[]
}

export function createProfileManager(
  storage: StorageAPI,
  masterPassword: MasterPasswordManager,
): ProfileManager {
  async function getIndex(): Promise<readonly ProfileIndex[]> {
    const index = await storage.get<readonly ProfileIndex[]>('profileIndex')
    return index ?? []
  }

  async function setIndex(index: readonly ProfileIndex[]): Promise<void> {
    await storage.set('profileIndex', index)
  }

  async function encryptProfile(profile: Profile): Promise<EncryptedData> {
    const key = masterPassword.getKey()
    return encrypt(JSON.stringify(profile), key)
  }

  async function decryptProfile(data: EncryptedData): Promise<Profile> {
    const key = masterPassword.getKey()
    const json = await decrypt(data, key)
    return JSON.parse(json) as Profile
  }

  return {
    async createProfile(profile: Profile): Promise<Profile> {
      const now = new Date().toISOString()
      const newProfile: Profile = {
        ...profile,
        createdAt: now,
        updatedAt: now,
      }

      const encrypted = await encryptProfile(newProfile)
      await storage.set(`${PROFILES_KEY}:${newProfile.id}`, encrypted)

      const index = await getIndex()
      const newIndex: ProfileIndex = {
        id: newProfile.id,
        name: newProfile.name,
        isDefault: newProfile.isDefault,
        domainBindings: [...newProfile.domainBindings],
      }
      await setIndex([...index, newIndex])

      if (newProfile.isDefault) {
        await storage.set(DEFAULT_PROFILE_KEY, newProfile.id)
      }

      return newProfile
    },

    async getProfile(id: string): Promise<Profile | null> {
      const encrypted = await storage.get<EncryptedData>(`${PROFILES_KEY}:${id}`)
      if (!encrypted) {
        return null
      }
      return decryptProfile(encrypted)
    },

    async updateProfile(id: string, updates: Partial<Profile>): Promise<Profile> {
      const existing = await storage.get<EncryptedData>(`${PROFILES_KEY}:${id}`)
      if (!existing) {
        throw new Error(`Profile not found: ${id}`)
      }

      const current = await decryptProfile(existing)
      const updated: Profile = {
        ...current,
        ...updates,
        id: current.id, // prevent id change
        updatedAt: new Date().toISOString(),
      }

      const encrypted = await encryptProfile(updated)
      await storage.set(`${PROFILES_KEY}:${id}`, encrypted)

      const index = await getIndex()
      const updatedIndex = index.map((entry) =>
        entry.id === id
          ? {
              id: updated.id,
              name: updated.name,
              isDefault: updated.isDefault,
              domainBindings: [...updated.domainBindings],
            }
          : entry,
      )
      await setIndex(updatedIndex)

      return updated
    },

    async deleteProfile(id: string): Promise<void> {
      await storage.remove(`${PROFILES_KEY}:${id}`)

      const index = await getIndex()
      await setIndex(index.filter((entry) => entry.id !== id))

      const defaultId = await storage.get<string>(DEFAULT_PROFILE_KEY)
      if (defaultId === id) {
        await storage.remove(DEFAULT_PROFILE_KEY)
      }
    },

    async listProfiles(): Promise<ReadonlyArray<{ id: string; name: string; isDefault: boolean }>> {
      const index = await getIndex()
      return index.map(({ id, name, isDefault }) => ({ id, name, isDefault }))
    },

    async setDefaultProfile(id: string): Promise<void> {
      const index = await getIndex()
      const exists = index.some((entry) => entry.id === id)
      if (!exists) {
        throw new Error(`Profile not found: ${id}`)
      }

      const updatedIndex = index.map((entry) => ({
        ...entry,
        isDefault: entry.id === id,
      }))
      await setIndex(updatedIndex)
      await storage.set(DEFAULT_PROFILE_KEY, id)
    },

    async getProfileForDomain(domain: string): Promise<Profile | null> {
      const index = await getIndex()
      const match = index.find((entry) =>
        entry.domainBindings.some((d) => d === domain),
      )

      if (match) {
        return this.getProfile(match.id)
      }

      const defaultId = await storage.get<string>(DEFAULT_PROFILE_KEY)
      if (defaultId) {
        return this.getProfile(defaultId)
      }

      return null
    },
  }
}
