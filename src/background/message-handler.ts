// Message handler - routes messages from content script/popup to appropriate services

import type { Message, MessageResponse, AuthStateData, ProfileListItem, AnalyzeFormResponse, ExtractedProfileData, GmailEmailData } from '../types/messages.ts'
import type { ProfileManager } from './profile.ts'
import type { MasterPasswordManager } from './master-password.ts'
import type { MappingService } from './mapping-service.ts'
import type { CacheManager } from './cache-manager.ts'
import type { StorageAPI } from './storage.ts'
import type { ClaudeApiClient } from './claude-api.ts'
import type { GmailService } from './gmail-service.ts'

export interface MessageHandlerDeps {
  readonly profileManager: ProfileManager
  readonly masterPassword: MasterPasswordManager
  readonly mappingService: MappingService
  readonly cacheManager: CacheManager
  readonly storage: StorageAPI
  readonly onApiKeyChanged?: (apiKey: string) => void
  readonly getClaudeApiClient?: () => Promise<ClaudeApiClient | null> | ClaudeApiClient | null
  readonly gmailService?: GmailService
}

type ResponseSender = (response: MessageResponse<unknown>) => void

function success<T>(data: T): MessageResponse<T> {
  return { success: true, data }
}

function error(message: string): MessageResponse<never> {
  return { success: false, error: message }
}

export function createMessageHandler(deps: MessageHandlerDeps) {
  async function handleMessage(
    message: Message,
    sendResponse: ResponseSender,
  ): Promise<void> {
    try {
      switch (message.type) {
        case 'GET_AUTH_STATE': {
          const isSetup = await deps.masterPassword.isSetup()
          if (!isSetup) {
            sendResponse(success<AuthStateData>({ state: 'needs_setup' }))
          } else if (deps.masterPassword.isLocked()) {
            sendResponse(success<AuthStateData>({ state: 'locked' }))
          } else {
            sendResponse(success<AuthStateData>({ state: 'unlocked' }))
          }
          break
        }

        case 'SETUP_MASTER_PASSWORD': {
          await deps.masterPassword.setupMasterPassword(message.password)
          sendResponse(success({ state: 'unlocked' }))
          break
        }

        case 'UNLOCK': {
          const unlocked = await deps.masterPassword.unlock(message.password)
          if (unlocked) {
            sendResponse(success<AuthStateData>({ state: 'unlocked' }))
          } else {
            sendResponse(error('Invalid password'))
          }
          break
        }

        case 'LOCK': {
          deps.masterPassword.lock()
          sendResponse(success<AuthStateData>({ state: 'locked' }))
          break
        }

        case 'GET_PROFILES': {
          if (deps.masterPassword.isLocked()) {
            sendResponse(error('Locked'))
            return
          }
          const profiles = await deps.profileManager.listProfiles()
          sendResponse(success<readonly ProfileListItem[]>(profiles))
          break
        }

        case 'ANALYZE_FORM': {
          if (deps.masterPassword.isLocked()) {
            sendResponse(error('Locked'))
            return
          }

          deps.masterPassword.resetAutoLockTimer()

          // Get profile
          const profileId = message.profileId
          let profile
          if (profileId) {
            profile = await deps.profileManager.getProfile(profileId)
          } else {
            // Use domain-bound or default profile
            const domain = new URL(message.pageContext.url).hostname
            profile = await deps.profileManager.getProfileForDomain(domain)
          }

          if (!profile) {
            sendResponse(error('No profile found'))
            return
          }

          // Compute form hash
          const structure = message.fields.map((f) => ({
            name: f.name,
            type: f.type,
            label: f.label,
            autocomplete: f.autocomplete,
          }))
          const data = JSON.stringify(structure)
          const encoder = new TextEncoder()
          const buffer = await crypto.subtle.digest('SHA-256', encoder.encode(data))
          const hashArray = Array.from(new Uint8Array(buffer))
          const formHash = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')

          const result = await deps.mappingService.analyzeAndMap(
            message.fields,
            message.pageContext,
            formHash,
            profile,
          )

          sendResponse(success<AnalyzeFormResponse>({
            mappings: result.mappings,
            formHash: result.formHash,
            cached: result.cached,
          }))
          break
        }

        case 'SAVE_CORRECTION': {
          if (deps.masterPassword.isLocked()) {
            sendResponse(error('Locked'))
            return
          }

          const correction = {
            id: crypto.randomUUID(),
            domain: message.domain,
            formHash: message.formHash,
            fieldId: message.fieldId,
            originalProfileKey: message.originalProfileKey,
            correctedProfileKey: message.correctedProfileKey,
            correctedValue: message.correctedValue,
            createdAt: new Date().toISOString(),
          }

          await deps.cacheManager.addCorrection(correction)
          // Invalidate cache so next fill uses correction
          await deps.cacheManager.invalidateCache(message.formHash)
          sendResponse(success(correction))
          break
        }

        case 'TRIGGER_AUTOFILL': {
          // This triggers the content script to start fill
          // Handled via tabs.sendMessage in service worker
          sendResponse(success(null))
          break
        }

        case 'FORMS_DETECTED': {
          // Content script informing about detected forms
          sendResponse(success(null))
          break
        }

        case 'CREATE_PROFILE': {
          if (deps.masterPassword.isLocked()) {
            sendResponse(error('Locked'))
            return
          }
          deps.masterPassword.resetAutoLockTimer()
          const created = await deps.profileManager.createProfile(message.profile)
          sendResponse(success(created))
          break
        }

        case 'UPDATE_PROFILE': {
          if (deps.masterPassword.isLocked()) {
            sendResponse(error('Locked'))
            return
          }
          deps.masterPassword.resetAutoLockTimer()
          const updated = await deps.profileManager.updateProfile(message.id, message.updates)
          sendResponse(success(updated))
          break
        }

        case 'DELETE_PROFILE': {
          if (deps.masterPassword.isLocked()) {
            sendResponse(error('Locked'))
            return
          }
          deps.masterPassword.resetAutoLockTimer()
          await deps.profileManager.deleteProfile(message.id)
          sendResponse(success(null))
          break
        }

        case 'GET_PROFILE': {
          if (deps.masterPassword.isLocked()) {
            sendResponse(error('Locked'))
            return
          }
          deps.masterPassword.resetAutoLockTimer()
          const profile = await deps.profileManager.getProfile(message.id)
          if (!profile) {
            sendResponse(error('Profile not found'))
            return
          }
          sendResponse(success(profile))
          break
        }

        case 'SET_DEFAULT_PROFILE': {
          if (deps.masterPassword.isLocked()) {
            sendResponse(error('Locked'))
            return
          }
          deps.masterPassword.resetAutoLockTimer()
          await deps.profileManager.setDefaultProfile(message.id)
          sendResponse(success(null))
          break
        }

        case 'GET_API_KEY': {
          const apiKey = await deps.storage.get<string>('claudeApiKey')
          sendResponse(success(apiKey ?? ''))
          break
        }

        case 'SET_API_KEY': {
          await deps.storage.set('claudeApiKey', message.apiKey)
          deps.onApiKeyChanged?.(message.apiKey)
          sendResponse(success(null))
          break
        }

        case 'EXTRACT_PROFILE': {
          if (deps.masterPassword.isLocked()) {
            sendResponse(error('Locked'))
            return
          }
          deps.masterPassword.resetAutoLockTimer()
          const client = await Promise.resolve(deps.getClaudeApiClient?.())
          if (!client) {
            sendResponse(error('APIキーが設定されていません'))
            return
          }
          const extracted = await client.extractProfile(message.text)
          sendResponse(success<ExtractedProfileData>(extracted))
          break
        }

        case 'GMAIL_FETCH_EMAILS': {
          if (deps.masterPassword.isLocked()) {
            sendResponse(error('Locked'))
            return
          }
          deps.masterPassword.resetAutoLockTimer()

          const googleClientId = await deps.storage.get<string>('googleClientId')
          if (!googleClientId) {
            sendResponse(error('Google Client IDが設定されていません。APIキー設定から設定してください。'))
            return
          }

          if (!deps.gmailService) {
            sendResponse(error('Gmail service not available'))
            return
          }

          const token = await deps.gmailService.authenticate(googleClientId)
          const emails = await deps.gmailService.fetchRecentEmails(token, message.maxResults ?? 20)
          sendResponse(success<readonly GmailEmailData[]>(emails))
          break
        }

        case 'GET_GOOGLE_CLIENT_ID': {
          const clientId = await deps.storage.get<string>('googleClientId')
          sendResponse(success(clientId ?? ''))
          break
        }

        case 'SET_GOOGLE_CLIENT_ID': {
          await deps.storage.set('googleClientId', message.clientId)
          sendResponse(success(null))
          break
        }

        default: {
          sendResponse(error(`Unknown message type: ${(message as Message).type}`))
        }
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error'
      sendResponse(error(errorMessage))
    }
  }

  return { handleMessage }
}
