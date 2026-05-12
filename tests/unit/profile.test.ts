import { describe, it, expect, beforeEach } from 'vitest'
import { createProfileManager } from '../../src/background/profile.ts'
import { createMasterPasswordManager } from '../../src/background/master-password.ts'
import { createMemoryStorage } from '../../src/background/storage.ts'
import type { Profile } from '../../src/types/profile.ts'
import { createEmptyField } from '../../src/types/profile.ts'

function createTestProfile(overrides: Partial<Profile> = {}): Profile {
  const emptyField = createEmptyField('')

  return {
    id: 'test-1',
    name: 'Test Profile',
    isDefault: false,
    domainBindings: [],
    createdAt: '',
    updatedAt: '',
    basic: {
      lastName: createEmptyField('[REDACTED_LAST_NAME_JP]'),
      firstName: createEmptyField('[REDACTED_FIRST_NAME_JP]'),
      lastNameKana: createEmptyField('ヤマダ'),
      firstNameKana: createEmptyField('タロウ'),
      lastNameRomaji: createEmptyField('REDACTED_LAST'),
      firstNameRomaji: createEmptyField('REDACTED_FIRST'),
      email: createEmptyField('[REDACTED_EMAIL]'),
      emailSub: emptyField,
      phone: createEmptyField('[REDACTED_PHONE]'),
      phoneMobile: emptyField,
      birthday: createEmptyField('1990-01-01'),
      gender: createEmptyField('male'),
      nationality: createEmptyField('JP'),
    },
    address: {
      postalCode: createEmptyField('100-0001'),
      prefecture: createEmptyField('東京都'),
      city: createEmptyField('[REDACTED_CITY]'),
      town: createEmptyField('[REDACTED_STREET]'),
      building: emptyField,
      addressLine1: emptyField,
      addressLine2: emptyField,
      state: emptyField,
      country: createEmptyField('Japan'),
    },
    work: {
      company: emptyField,
      department: emptyField,
      title: emptyField,
      companyPhone: emptyField,
      companyEmail: emptyField,
      companyAddress: {
        postalCode: emptyField,
        prefecture: emptyField,
        city: emptyField,
        town: emptyField,
        building: emptyField,
        addressLine1: emptyField,
        addressLine2: emptyField,
        state: emptyField,
        country: emptyField,
      },
      industry: emptyField,
      employeeCount: emptyField,
    },
    financial: {
      creditCard: {
        number: emptyField,
        name: emptyField,
        expiry: emptyField,
      },
      bankAccount: {
        bankName: emptyField,
        branchName: emptyField,
        accountType: emptyField,
        accountNumber: emptyField,
        accountHolder: emptyField,
      },
    },
    social: {
      website: emptyField,
      twitter: emptyField,
      facebook: emptyField,
      linkedin: emptyField,
      github: emptyField,
      instagram: emptyField,
    },
    custom: {},
    ...overrides,
  }
}

describe('profile management', () => {
  let storage: ReturnType<typeof createMemoryStorage>
  let masterPassword: ReturnType<typeof createMasterPasswordManager>
  let profileManager: ReturnType<typeof createProfileManager>

  beforeEach(async () => {
    storage = createMemoryStorage()
    masterPassword = createMasterPasswordManager(storage)
    await masterPassword.setupMasterPassword('DUMMY_MASTER_PASSWORD')
    profileManager = createProfileManager(storage, masterPassword)
  })

  describe('createProfile', () => {
    it('should create a profile and return it', async () => {
      const profile = createTestProfile()
      const created = await profileManager.createProfile(profile)

      expect(created.id).toBe('test-1')
      expect(created.name).toBe('Test Profile')
      expect(created.createdAt).toBeTruthy()
      expect(created.updatedAt).toBeTruthy()
    })

    it('should store profile encrypted in storage', async () => {
      const profile = createTestProfile()
      await profileManager.createProfile(profile)

      // Direct storage access should return encrypted data
      const stored = await storage.get('profiles:test-1')
      expect(stored).toBeDefined()
      expect(stored).toHaveProperty('ciphertext')
      expect(stored).toHaveProperty('iv')
    })
  })

  describe('getProfile', () => {
    it('should retrieve and decrypt a profile', async () => {
      const profile = createTestProfile()
      await profileManager.createProfile(profile)

      const retrieved = await profileManager.getProfile('test-1')
      expect(retrieved).not.toBeNull()
      expect(retrieved?.basic.lastName.value).toBe('[REDACTED_LAST_NAME_JP]')
      expect(retrieved?.basic.email.value).toBe('[REDACTED_EMAIL]')
    })

    it('should return null for non-existent profile', async () => {
      const result = await profileManager.getProfile('non-existent')
      expect(result).toBeNull()
    })
  })

  describe('updateProfile', () => {
    it('should update profile fields immutably', async () => {
      const profile = createTestProfile()
      await profileManager.createProfile(profile)

      const updated = await profileManager.updateProfile('test-1', {
        name: 'Updated Profile',
      })

      expect(updated.name).toBe('Updated Profile')
      expect(updated.id).toBe('test-1') // id preserved
      expect(updated.basic.lastName.value).toBe('[REDACTED_LAST_NAME_JP]') // other fields preserved
    })

    it('should update the updatedAt timestamp', async () => {
      const profile = createTestProfile()
      const created = await profileManager.createProfile(profile)

      const updated = await profileManager.updateProfile('test-1', {
        name: 'New Name',
      })

      expect(new Date(updated.updatedAt).getTime()).toBeGreaterThanOrEqual(
        new Date(created.updatedAt).getTime(),
      )
    })

    it('should not allow changing the id', async () => {
      const profile = createTestProfile()
      await profileManager.createProfile(profile)

      const updated = await profileManager.updateProfile('test-1', {
        id: 'different-id',
      } as Partial<Profile>)

      expect(updated.id).toBe('test-1')
    })

    it('should throw for non-existent profile', async () => {
      await expect(
        profileManager.updateProfile('non-existent', { name: 'test' }),
      ).rejects.toThrow('Profile not found')
    })
  })

  describe('deleteProfile', () => {
    it('should remove profile from storage', async () => {
      const profile = createTestProfile()
      await profileManager.createProfile(profile)
      await profileManager.deleteProfile('test-1')

      const result = await profileManager.getProfile('test-1')
      expect(result).toBeNull()
    })

    it('should remove from profile index', async () => {
      const profile = createTestProfile()
      await profileManager.createProfile(profile)
      await profileManager.deleteProfile('test-1')

      const list = await profileManager.listProfiles()
      expect(list).toHaveLength(0)
    })
  })

  describe('listProfiles', () => {
    it('should list all profiles with summary info', async () => {
      await profileManager.createProfile(createTestProfile({ id: 'p1', name: 'Work' }))
      await profileManager.createProfile(createTestProfile({ id: 'p2', name: 'Personal' }))

      const list = await profileManager.listProfiles()
      expect(list).toHaveLength(2)
      expect(list[0]).toEqual({ id: 'p1', name: 'Work', isDefault: false })
      expect(list[1]).toEqual({ id: 'p2', name: 'Personal', isDefault: false })
    })

    it('should return empty array when no profiles exist', async () => {
      const list = await profileManager.listProfiles()
      expect(list).toHaveLength(0)
    })
  })

  describe('setDefaultProfile', () => {
    it('should set a profile as default', async () => {
      await profileManager.createProfile(createTestProfile({ id: 'p1', name: 'Work' }))
      await profileManager.createProfile(createTestProfile({ id: 'p2', name: 'Personal' }))

      await profileManager.setDefaultProfile('p2')

      const list = await profileManager.listProfiles()
      expect(list.find((p) => p.id === 'p1')?.isDefault).toBe(false)
      expect(list.find((p) => p.id === 'p2')?.isDefault).toBe(true)
    })

    it('should throw for non-existent profile', async () => {
      await expect(
        profileManager.setDefaultProfile('non-existent'),
      ).rejects.toThrow('Profile not found')
    })
  })

  describe('getProfileForDomain', () => {
    it('should return profile bound to domain', async () => {
      await profileManager.createProfile(
        createTestProfile({
          id: 'p1',
          name: 'Work',
          domainBindings: ['company.com'],
        }),
      )

      const result = await profileManager.getProfileForDomain('company.com')
      expect(result?.id).toBe('p1')
      expect(result?.name).toBe('Work')
    })

    it('should fall back to default profile when no domain match', async () => {
      await profileManager.createProfile(
        createTestProfile({ id: 'p1', name: 'Default', isDefault: true }),
      )

      await profileManager.setDefaultProfile('p1')
      const result = await profileManager.getProfileForDomain('unknown.com')
      expect(result?.id).toBe('p1')
    })

    it('should return null when no match and no default', async () => {
      const result = await profileManager.getProfileForDomain('unknown.com')
      expect(result).toBeNull()
    })
  })

  describe('edge cases', () => {
    it('should handle deleting non-existent profile silently', async () => {
      await expect(
        profileManager.deleteProfile('non-existent'),
      ).resolves.toBeUndefined()
    })

    it('should handle deleting default profile and clearing default', async () => {
      await profileManager.createProfile(
        createTestProfile({ id: 'p1', name: 'Default', isDefault: true }),
      )
      await profileManager.setDefaultProfile('p1')
      await profileManager.deleteProfile('p1')

      const result = await profileManager.getProfileForDomain('any.com')
      expect(result).toBeNull()
    })

    it('should throw when CRUD operations are called while locked', async () => {
      await profileManager.createProfile(createTestProfile({ id: 'p1' }))
      masterPassword.lock()

      await expect(
        profileManager.getProfile('p1'),
      ).rejects.toThrow('Master password is locked')
    })

    it('should handle domain binding with multiple profiles', async () => {
      await profileManager.createProfile(
        createTestProfile({ id: 'p1', name: 'Work', domainBindings: ['example.com'] }),
      )
      await profileManager.createProfile(
        createTestProfile({ id: 'p2', name: 'Personal', domainBindings: ['example.com'] }),
      )

      // First match wins
      const result = await profileManager.getProfileForDomain('example.com')
      expect(result?.id).toBe('p1')
    })

    it('should update domain bindings via updateProfile', async () => {
      await profileManager.createProfile(createTestProfile({ id: 'p1', domainBindings: [] }))
      await profileManager.updateProfile('p1', { domainBindings: ['new-domain.com'] })

      const result = await profileManager.getProfileForDomain('new-domain.com')
      expect(result?.id).toBe('p1')
    })
  })
})

describe('master password', () => {
  let storage: ReturnType<typeof createMemoryStorage>
  let masterPassword: ReturnType<typeof createMasterPasswordManager>

  beforeEach(() => {
    storage = createMemoryStorage()
    masterPassword = createMasterPasswordManager(storage)
  })

  it('should start in locked state', () => {
    expect(masterPassword.isLocked()).toBe(true)
  })

  it('should not be setup initially', async () => {
    expect(await masterPassword.isSetup()).toBe(false)
  })

  it('should setup and unlock', async () => {
    await masterPassword.setupMasterPassword('test123')
    expect(masterPassword.isLocked()).toBe(false)
    expect(await masterPassword.isSetup()).toBe(true)
  })

  it('should lock and unlock', async () => {
    await masterPassword.setupMasterPassword('test123')
    masterPassword.lock()
    expect(masterPassword.isLocked()).toBe(true)

    const success = await masterPassword.unlock('test123')
    expect(success).toBe(true)
    expect(masterPassword.isLocked()).toBe(false)
  })

  it('should reject wrong password', async () => {
    await masterPassword.setupMasterPassword('correct')
    masterPassword.lock()

    const success = await masterPassword.unlock('wrong')
    expect(success).toBe(false)
    expect(masterPassword.isLocked()).toBe(true)
  })

  it('should throw when getting key while locked', async () => {
    expect(() => masterPassword.getKey()).toThrow('Master password is locked')
  })

  it('should return key when unlocked', async () => {
    await masterPassword.setupMasterPassword('test123')
    const key = masterPassword.getKey()
    expect(key).toBeDefined()
    expect(key.type).toBe('secret')
  })

  it('should change master password', async () => {
    await masterPassword.setupMasterPassword('old-password')
    masterPassword.lock()

    const success = await masterPassword.changeMasterPassword('old-password', 'new-password')
    expect(success).toBe(true)
    expect(masterPassword.isLocked()).toBe(false)

    masterPassword.lock()
    const unlocked = await masterPassword.unlock('new-password')
    expect(unlocked).toBe(true)
  })

  it('should fail to change password with wrong current password', async () => {
    await masterPassword.setupMasterPassword('correct')
    masterPassword.lock()

    const success = await masterPassword.changeMasterPassword('wrong', 'new')
    expect(success).toBe(false)
  })

  it('should return false when unlocking without setup', async () => {
    const success = await masterPassword.unlock('any-password')
    expect(success).toBe(false)
  })

  it('should reset auto-lock timer when called while unlocked', async () => {
    await masterPassword.setupMasterPassword('test123')
    expect(masterPassword.isLocked()).toBe(false)

    masterPassword.resetAutoLockTimer()
    expect(masterPassword.isLocked()).toBe(false)
  })

  it('should not reset auto-lock timer when locked', () => {
    masterPassword.resetAutoLockTimer()
    expect(masterPassword.isLocked()).toBe(true)
  })
})
