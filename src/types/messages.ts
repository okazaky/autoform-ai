// Message protocol types for Content Script ↔ Service Worker communication
// Discriminated union pattern for type-safe messaging

import type { FormField, PageContext, FieldMapping } from './mapping.ts'

// === Request Messages ===

export interface AnalyzeFormMessage {
  readonly type: 'ANALYZE_FORM'
  readonly fields: readonly FormField[]
  readonly pageContext: PageContext
  readonly profileId?: string
}

export interface FillFormMessage {
  readonly type: 'FILL_FORM'
  readonly mappings: readonly FieldMapping[]
  readonly profileId: string
}

export interface GetProfilesMessage {
  readonly type: 'GET_PROFILES'
}

export interface UnlockMessage {
  readonly type: 'UNLOCK'
  readonly password: string
}

export interface LockMessage {
  readonly type: 'LOCK'
}

export interface GetAuthStateMessage {
  readonly type: 'GET_AUTH_STATE'
}

export interface SaveCorrectionMessage {
  readonly type: 'SAVE_CORRECTION'
  readonly domain: string
  readonly formHash: string
  readonly fieldId: string
  readonly originalProfileKey: string
  readonly correctedProfileKey: string
  readonly correctedValue: string
}

export interface TriggerAutofillMessage {
  readonly type: 'TRIGGER_AUTOFILL'
  readonly profileId?: string
}

export interface FormsDetectedMessage {
  readonly type: 'FORMS_DETECTED'
  readonly formCount: number
  readonly fieldCount: number
}

export interface SetupMasterPasswordMessage {
  readonly type: 'SETUP_MASTER_PASSWORD'
  readonly password: string
}

// === Profile CRUD Messages ===

export interface CreateProfileMessage {
  readonly type: 'CREATE_PROFILE'
  readonly profile: import('./profile.ts').Profile
}

export interface UpdateProfileMessage {
  readonly type: 'UPDATE_PROFILE'
  readonly id: string
  readonly updates: Partial<import('./profile.ts').Profile>
}

export interface DeleteProfileMessage {
  readonly type: 'DELETE_PROFILE'
  readonly id: string
}

export interface GetProfileMessage {
  readonly type: 'GET_PROFILE'
  readonly id: string
}

export interface SetDefaultProfileMessage {
  readonly type: 'SET_DEFAULT_PROFILE'
  readonly id: string
}

// === AI Import Messages ===

export interface ExtractProfileMessage {
  readonly type: 'EXTRACT_PROFILE'
  readonly text: string
}

export interface ExtractedProfileData {
  readonly [key: string]: string  // dot-notation key → value
}

// === Gmail Messages ===

export interface GmailFetchMessage {
  readonly type: 'GMAIL_FETCH_EMAILS'
  readonly maxResults?: number
}

export interface GmailEmailData {
  readonly id: string
  readonly subject: string
  readonly from: string
  readonly body: string
  readonly date: string
}

export interface GetGoogleClientIdMessage {
  readonly type: 'GET_GOOGLE_CLIENT_ID'
}

export interface SetGoogleClientIdMessage {
  readonly type: 'SET_GOOGLE_CLIENT_ID'
  readonly clientId: string
}

// === API Key Messages ===

export interface GetApiKeyMessage {
  readonly type: 'GET_API_KEY'
}

export interface SetApiKeyMessage {
  readonly type: 'SET_API_KEY'
  readonly apiKey: string
}

export type Message =
  | AnalyzeFormMessage
  | FillFormMessage
  | GetProfilesMessage
  | UnlockMessage
  | LockMessage
  | GetAuthStateMessage
  | SaveCorrectionMessage
  | TriggerAutofillMessage
  | FormsDetectedMessage
  | SetupMasterPasswordMessage
  | CreateProfileMessage
  | UpdateProfileMessage
  | DeleteProfileMessage
  | GetProfileMessage
  | SetDefaultProfileMessage
  | GetApiKeyMessage
  | SetApiKeyMessage
  | ExtractProfileMessage
  | GmailFetchMessage
  | GetGoogleClientIdMessage
  | SetGoogleClientIdMessage

// === Response ===

export interface MessageResponse<T> {
  readonly success: boolean
  readonly data?: T
  readonly error?: string
}

// === Auth State ===

export type AuthState = 'needs_setup' | 'locked' | 'unlocked'

export interface AuthStateData {
  readonly state: AuthState
}

// === Profile List Item ===

export interface ProfileListItem {
  readonly id: string
  readonly name: string
  readonly isDefault: boolean
}

// === Analyze Form Response ===

export interface AnalyzeFormResponse {
  readonly mappings: readonly FieldMapping[]
  readonly formHash: string
  readonly cached: boolean
}
