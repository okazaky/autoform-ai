// Message handler tests

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createMessageHandler } from '../../src/background/message-handler.ts'
import type { MessageHandlerDeps } from '../../src/background/message-handler.ts'
import type { Message, MessageResponse } from '../../src/types/messages.ts'

const MASTER_TEST_CREDENTIAL = 'DUMMY_MASTER_CREDENTIAL'

function createMockDeps(): MessageHandlerDeps {
  return {
    masterPassword: {
      isSetup: vi.fn().mockResolvedValue(true),
      isLocked: vi.fn().mockReturnValue(false),
      unlock: vi.fn().mockResolvedValue(true),
      lock: vi.fn(),
      setupMasterPassword: vi.fn().mockResolvedValue(undefined),
      getKey: vi.fn(),
      changeMasterPassword: vi.fn(),
      resetAutoLockTimer: vi.fn(),
    },
    profileManager: {
      listProfiles: vi.fn().mockResolvedValue([
        { id: 'p1', name: 'Default', isDefault: true },
      ]),
      getProfile: vi.fn().mockResolvedValue(null),
      createProfile: vi.fn().mockResolvedValue({ id: 'new-id', name: 'Test' }),
      updateProfile: vi.fn().mockResolvedValue({ id: 'p1', name: 'Updated' }),
      deleteProfile: vi.fn().mockResolvedValue(undefined),
      setDefaultProfile: vi.fn().mockResolvedValue(undefined),
      getProfileForDomain: vi.fn().mockResolvedValue(null),
    },
    mappingService: {
      analyzeAndMap: vi.fn().mockResolvedValue({
        mappings: [],
        formHash: 'test-hash',
        cached: false,
      }),
    },
    cacheManager: {
      getCachedMapping: vi.fn().mockResolvedValue(null),
      setCachedMapping: vi.fn(),
      invalidateCache: vi.fn(),
      addCorrection: vi.fn(),
      getCorrections: vi.fn().mockResolvedValue([]),
      getCorrectionsByFormHash: vi.fn().mockResolvedValue([]),
      pruneOldCaches: vi.fn(),
    },
    storage: {
      get: vi.fn().mockResolvedValue(undefined),
      set: vi.fn().mockResolvedValue(undefined),
      remove: vi.fn().mockResolvedValue(undefined),
      getAll: vi.fn().mockResolvedValue({}),
    },
    onApiKeyChanged: vi.fn(),
    getClaudeApiClient: vi.fn().mockReturnValue({
      mapFields: vi.fn().mockResolvedValue([]),
      extractProfile: vi.fn().mockResolvedValue({ 'basic.lastName': '[REDACTED_LAST_NAME_JP]', 'basic.firstName': '[REDACTED_FIRST_NAME_JP]' }),
    }),
    gmailService: {
      authenticate: vi.fn().mockResolvedValue('DUMMY_GMAIL_ACCESS_TOKEN'),
      fetchRecentEmails: vi.fn().mockResolvedValue([
        { id: 'msg1', subject: 'テスト', from: '[REDACTED_EMAIL]', body: '本文', date: '2025-01-01T00:00:00Z' },
      ]),
    },
  }
}

describe('MessageHandler', () => {
  let deps: MessageHandlerDeps
  let handler: ReturnType<typeof createMessageHandler>

  beforeEach(() => {
    deps = createMockDeps()
    handler = createMessageHandler(deps)
  })

  function handle(message: Message): Promise<MessageResponse<unknown>> {
    return new Promise((resolve) => {
      handler.handleMessage(message, resolve)
    })
  }

  describe('GET_AUTH_STATE', () => {
    it('should return needs_setup when not setup', async () => {
      vi.mocked(deps.masterPassword.isSetup).mockResolvedValue(false)

      const response = await handle({ type: 'GET_AUTH_STATE' })
      expect(response.success).toBe(true)
      expect(response.data).toEqual({ state: 'needs_setup' })
    })

    it('should return locked when setup but locked', async () => {
      vi.mocked(deps.masterPassword.isLocked).mockReturnValue(true)

      const response = await handle({ type: 'GET_AUTH_STATE' })
      expect(response.success).toBe(true)
      expect(response.data).toEqual({ state: 'locked' })
    })

    it('should return unlocked when setup and unlocked', async () => {
      const response = await handle({ type: 'GET_AUTH_STATE' })
      expect(response.success).toBe(true)
      expect(response.data).toEqual({ state: 'unlocked' })
    })
  })

  describe('SETUP_MASTER_PASSWORD', () => {
    it('should setup master password', async () => {
      const response = await handle({
        type: 'SETUP_MASTER_PASSWORD',
        password: MASTER_TEST_CREDENTIAL,
      })

      expect(response.success).toBe(true)
      expect(deps.masterPassword.setupMasterPassword).toHaveBeenCalledWith(MASTER_TEST_CREDENTIAL)
    })
  })

  describe('UNLOCK', () => {
    it('should unlock with correct password', async () => {
      const response = await handle({ type: 'UNLOCK', password: 'correct' })

      expect(response.success).toBe(true)
      expect(response.data).toEqual({ state: 'unlocked' })
    })

    it('should fail with wrong password', async () => {
      vi.mocked(deps.masterPassword.unlock).mockResolvedValue(false)

      const response = await handle({ type: 'UNLOCK', password: 'wrong' })
      expect(response.success).toBe(false)
      expect(response.error).toBe('Invalid password')
    })
  })

  describe('LOCK', () => {
    it('should lock', async () => {
      const response = await handle({ type: 'LOCK' })

      expect(response.success).toBe(true)
      expect(deps.masterPassword.lock).toHaveBeenCalled()
    })
  })

  describe('GET_PROFILES', () => {
    it('should return profiles when unlocked', async () => {
      const response = await handle({ type: 'GET_PROFILES' })

      expect(response.success).toBe(true)
      expect(response.data).toEqual([{ id: 'p1', name: 'Default', isDefault: true }])
    })

    it('should fail when locked', async () => {
      vi.mocked(deps.masterPassword.isLocked).mockReturnValue(true)

      const response = await handle({ type: 'GET_PROFILES' })
      expect(response.success).toBe(false)
      expect(response.error).toBe('Locked')
    })
  })

  describe('ANALYZE_FORM', () => {
    it('should fail when locked', async () => {
      vi.mocked(deps.masterPassword.isLocked).mockReturnValue(true)

      const response = await handle({
        type: 'ANALYZE_FORM',
        fields: [],
        pageContext: { url: 'https://example.com', title: '', headings: [], formAction: '' },
      })

      expect(response.success).toBe(false)
      expect(response.error).toBe('Locked')
    })

    it('should fail when no profile found', async () => {
      const response = await handle({
        type: 'ANALYZE_FORM',
        fields: [{ id: 'f1', name: 'email', type: 'email', label: '', placeholder: '', autocomplete: '', required: false, surroundingText: '' }],
        pageContext: { url: 'https://example.com', title: '', headings: [], formAction: '' },
      })

      expect(response.success).toBe(false)
      expect(response.error).toBe('No profile found')
    })
  })

  describe('SAVE_CORRECTION', () => {
    it('should save correction and invalidate cache', async () => {
      const response = await handle({
        type: 'SAVE_CORRECTION',
        domain: 'example.com',
        formHash: 'hash1',
        fieldId: 'f1',
        originalProfileKey: 'basic.lastName',
        correctedProfileKey: 'basic.firstName',
        correctedValue: 'REDACTED_FIRST',
      })

      expect(response.success).toBe(true)
      expect(deps.cacheManager.addCorrection).toHaveBeenCalled()
      expect(deps.cacheManager.invalidateCache).toHaveBeenCalledWith('hash1')
    })

    it('should fail when locked', async () => {
      vi.mocked(deps.masterPassword.isLocked).mockReturnValue(true)

      const response = await handle({
        type: 'SAVE_CORRECTION',
        domain: 'example.com',
        formHash: 'hash1',
        fieldId: 'f1',
        originalProfileKey: 'basic.lastName',
        correctedProfileKey: 'basic.firstName',
        correctedValue: '',
      })

      expect(response.success).toBe(false)
    })
  })

  describe('TRIGGER_AUTOFILL', () => {
    it('should succeed', async () => {
      const response = await handle({ type: 'TRIGGER_AUTOFILL' })
      expect(response.success).toBe(true)
    })
  })

  describe('FORMS_DETECTED', () => {
    it('should succeed', async () => {
      const response = await handle({ type: 'FORMS_DETECTED', formCount: 1, fieldCount: 5 })
      expect(response.success).toBe(true)
    })
  })

  describe('CREATE_PROFILE', () => {
    it('should create profile when unlocked', async () => {
      const mockProfile = { id: 'new', name: 'Test' } as never
      vi.mocked(deps.profileManager.createProfile).mockResolvedValue(mockProfile)

      const response = await handle({ type: 'CREATE_PROFILE', profile: mockProfile })
      expect(response.success).toBe(true)
      expect(deps.profileManager.createProfile).toHaveBeenCalledWith(mockProfile)
    })

    it('should fail when locked', async () => {
      vi.mocked(deps.masterPassword.isLocked).mockReturnValue(true)

      const response = await handle({ type: 'CREATE_PROFILE', profile: {} as never })
      expect(response.success).toBe(false)
      expect(response.error).toBe('Locked')
    })
  })

  describe('UPDATE_PROFILE', () => {
    it('should update profile when unlocked', async () => {
      const updated = { id: 'p1', name: 'Updated' } as never
      vi.mocked(deps.profileManager.updateProfile).mockResolvedValue(updated)

      const response = await handle({ type: 'UPDATE_PROFILE', id: 'p1', updates: { name: 'Updated' } })
      expect(response.success).toBe(true)
      expect(deps.profileManager.updateProfile).toHaveBeenCalledWith('p1', { name: 'Updated' })
    })

    it('should fail when locked', async () => {
      vi.mocked(deps.masterPassword.isLocked).mockReturnValue(true)

      const response = await handle({ type: 'UPDATE_PROFILE', id: 'p1', updates: {} })
      expect(response.success).toBe(false)
      expect(response.error).toBe('Locked')
    })
  })

  describe('DELETE_PROFILE', () => {
    it('should delete profile when unlocked', async () => {
      const response = await handle({ type: 'DELETE_PROFILE', id: 'p1' })
      expect(response.success).toBe(true)
      expect(deps.profileManager.deleteProfile).toHaveBeenCalledWith('p1')
    })

    it('should fail when locked', async () => {
      vi.mocked(deps.masterPassword.isLocked).mockReturnValue(true)

      const response = await handle({ type: 'DELETE_PROFILE', id: 'p1' })
      expect(response.success).toBe(false)
      expect(response.error).toBe('Locked')
    })
  })

  describe('GET_PROFILE', () => {
    it('should return profile when found', async () => {
      const mockProfile = { id: 'p1', name: 'Test' }
      vi.mocked(deps.profileManager.getProfile).mockResolvedValue(mockProfile as never)

      const response = await handle({ type: 'GET_PROFILE', id: 'p1' })
      expect(response.success).toBe(true)
      expect(response.data).toEqual(mockProfile)
    })

    it('should fail when profile not found', async () => {
      vi.mocked(deps.profileManager.getProfile).mockResolvedValue(null)

      const response = await handle({ type: 'GET_PROFILE', id: 'nonexistent' })
      expect(response.success).toBe(false)
      expect(response.error).toBe('Profile not found')
    })

    it('should fail when locked', async () => {
      vi.mocked(deps.masterPassword.isLocked).mockReturnValue(true)

      const response = await handle({ type: 'GET_PROFILE', id: 'p1' })
      expect(response.success).toBe(false)
      expect(response.error).toBe('Locked')
    })
  })

  describe('SET_DEFAULT_PROFILE', () => {
    it('should set default profile when unlocked', async () => {
      const response = await handle({ type: 'SET_DEFAULT_PROFILE', id: 'p1' })
      expect(response.success).toBe(true)
      expect(deps.profileManager.setDefaultProfile).toHaveBeenCalledWith('p1')
    })

    it('should fail when locked', async () => {
      vi.mocked(deps.masterPassword.isLocked).mockReturnValue(true)

      const response = await handle({ type: 'SET_DEFAULT_PROFILE', id: 'p1' })
      expect(response.success).toBe(false)
      expect(response.error).toBe('Locked')
    })
  })

  describe('GET_API_KEY', () => {
    it('should return stored API key', async () => {
      vi.mocked(deps.storage.get).mockResolvedValue('[REDACTED_API_KEY]')

      const response = await handle({ type: 'GET_API_KEY' })
      expect(response.success).toBe(true)
      expect(response.data).toBe('[REDACTED_API_KEY]')
    })

    it('should return empty string when no key stored', async () => {
      vi.mocked(deps.storage.get).mockResolvedValue(undefined)

      const response = await handle({ type: 'GET_API_KEY' })
      expect(response.success).toBe(true)
      expect(response.data).toBe('')
    })
  })

  describe('SET_API_KEY', () => {
    it('should save API key and call onApiKeyChanged', async () => {
      const response = await handle({ type: 'SET_API_KEY', apiKey: '[REDACTED_API_KEY]' })
      expect(response.success).toBe(true)
      expect(deps.storage.set).toHaveBeenCalledWith('claudeApiKey', '[REDACTED_API_KEY]')
      expect(deps.onApiKeyChanged).toHaveBeenCalledWith('[REDACTED_API_KEY]')
    })
  })

  describe('EXTRACT_PROFILE', () => {
    it('should extract profile data when unlocked and API available', async () => {
      const response = await handle({ type: 'EXTRACT_PROFILE', text: '[REDACTED_FULL_NAME] [REDACTED_EMAIL]' })
      expect(response.success).toBe(true)
      expect(response.data).toEqual({ 'basic.lastName': '[REDACTED_LAST_NAME_JP]', 'basic.firstName': '[REDACTED_FIRST_NAME_JP]' })
    })

    it('should fail when locked', async () => {
      vi.mocked(deps.masterPassword.isLocked).mockReturnValue(true)

      const response = await handle({ type: 'EXTRACT_PROFILE', text: 'test' })
      expect(response.success).toBe(false)
      expect(response.error).toBe('Locked')
    })

    it('should fail when API client not available', async () => {
      vi.mocked(deps.getClaudeApiClient!).mockReturnValue(null)

      const response = await handle({ type: 'EXTRACT_PROFILE', text: 'test' })
      expect(response.success).toBe(false)
      expect(response.error).toBe('APIキーが設定されていません')
    })
  })

  describe('GMAIL_FETCH_EMAILS', () => {
    it('should fetch emails when unlocked and client ID set', async () => {
      vi.mocked(deps.storage.get).mockResolvedValue('DUMMY_GOOGLE_CLIENT_ID')

      const response = await handle({ type: 'GMAIL_FETCH_EMAILS', maxResults: 10 })
      expect(response.success).toBe(true)
      expect(deps.gmailService!.authenticate).toHaveBeenCalledWith('DUMMY_GOOGLE_CLIENT_ID')
      expect(deps.gmailService!.fetchRecentEmails).toHaveBeenCalledWith('DUMMY_GMAIL_ACCESS_TOKEN', 10)
    })

    it('should fail when locked', async () => {
      vi.mocked(deps.masterPassword.isLocked).mockReturnValue(true)

      const response = await handle({ type: 'GMAIL_FETCH_EMAILS' })
      expect(response.success).toBe(false)
      expect(response.error).toBe('Locked')
    })

    it('should fail when no Google Client ID set', async () => {
      vi.mocked(deps.storage.get).mockResolvedValue(undefined)

      const response = await handle({ type: 'GMAIL_FETCH_EMAILS' })
      expect(response.success).toBe(false)
      expect(response.error).toContain('Google Client ID')
    })
  })

  describe('GET_GOOGLE_CLIENT_ID', () => {
    it('should return stored client ID', async () => {
      vi.mocked(deps.storage.get).mockResolvedValue('DUMMY_GOOGLE_CLIENT_ID')

      const response = await handle({ type: 'GET_GOOGLE_CLIENT_ID' })
      expect(response.success).toBe(true)
      expect(response.data).toBe('DUMMY_GOOGLE_CLIENT_ID')
    })

    it('should return empty string when not set', async () => {
      vi.mocked(deps.storage.get).mockResolvedValue(undefined)

      const response = await handle({ type: 'GET_GOOGLE_CLIENT_ID' })
      expect(response.success).toBe(true)
      expect(response.data).toBe('')
    })
  })

  describe('SET_GOOGLE_CLIENT_ID', () => {
    it('should save client ID', async () => {
      const response = await handle({ type: 'SET_GOOGLE_CLIENT_ID', clientId: 'DUMMY_GOOGLE_CLIENT_ID_NEW' })
      expect(response.success).toBe(true)
      expect(deps.storage.set).toHaveBeenCalledWith('googleClientId', 'DUMMY_GOOGLE_CLIENT_ID_NEW')
    })
  })

  describe('error handling', () => {
    it('should return error for exceptions', async () => {
      vi.mocked(deps.masterPassword.isSetup).mockRejectedValue(new Error('Storage error'))

      const response = await handle({ type: 'GET_AUTH_STATE' })
      expect(response.success).toBe(false)
      expect(response.error).toBe('Storage error')
    })
  })
})
