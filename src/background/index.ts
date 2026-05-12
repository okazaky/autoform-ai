// AutoForm AI - Background Service Worker
// Initializes all modules and wires up message handling

import { createChromeStorage } from './storage.ts'
import { createMasterPasswordManager } from './master-password.ts'
import { createProfileManager } from './profile.ts'
import { createCacheManager } from './cache-manager.ts'
import { createClaudeApiClient } from './claude-api.ts'
import { createMappingService } from './mapping-service.ts'
import { createMessageHandler } from './message-handler.ts'
import { createGmailService } from './gmail-service.ts'
import type { Message, MessageResponse } from '../types/messages.ts'

// Initialize storage
const storage = createChromeStorage()

// Initialize master password manager
const masterPassword = createMasterPasswordManager(storage)

// Initialize profile manager
const profileManager = createProfileManager(storage, masterPassword)

// Initialize cache manager
const cacheManager = createCacheManager(storage)

// Claude API client (requires API key from storage)
// Always reads from storage if client is null (handles service worker restart)
let claudeApiClient: ReturnType<typeof createClaudeApiClient> | null = null

async function initClaudeApi(): Promise<void> {
  const apiKey = await storage.get<string>('claudeApiKey')
  if (apiKey) {
    claudeApiClient = createClaudeApiClient({ apiKey })
  }
}

async function getOrInitClaudeApi(): Promise<ReturnType<typeof createClaudeApiClient> | null> {
  if (!claudeApiClient) {
    await initClaudeApi()
  }
  return claudeApiClient
}

// Initialize mapping service (lazy - depends on Claude API)
function getMappingService() {
  return createMappingService({
    claudeApi: claudeApiClient,
    cacheManager,
    storage,
  })
}

// Re-initialize Claude API when key changes
function onApiKeyChanged(apiKey: string): void {
  if (apiKey) {
    claudeApiClient = createClaudeApiClient({ apiKey })
  } else {
    claudeApiClient = null
  }
}

// Initialize Gmail service
const gmailService = createGmailService()

// Initialize message handler
const messageHandler = createMessageHandler({
  profileManager,
  masterPassword,
  mappingService: getMappingService(),
  cacheManager,
  storage,
  onApiKeyChanged,
  getClaudeApiClient: getOrInitClaudeApi,
  gmailService,
})

// Wire up message listener
chrome.runtime.onMessage.addListener(
  (message: Message, _sender, sendResponse: (response: MessageResponse<unknown>) => void) => {
    messageHandler.handleMessage(message, sendResponse)
    return true // Keep channel open for async response
  },
)

// Auto-lock on idle
chrome.idle.onStateChanged.addListener((state) => {
  if (state === 'locked' || state === 'idle') {
    masterPassword.lock()
  }
})

// Initialize on install/startup
chrome.runtime.onInstalled.addListener(() => {
  initClaudeApi()
  // Prune old caches periodically
  cacheManager.pruneOldCaches()
})

chrome.runtime.onStartup.addListener(() => {
  initClaudeApi()
})

// Always initialize Claude API on service worker load (covers restart scenarios)
initClaudeApi()

console.log('AutoForm AI: Service Worker initialized')
