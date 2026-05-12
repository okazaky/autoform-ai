// AutoForm AI Popup - State machine: LOADING → NEEDS_SETUP / LOCKED / UNLOCKED

import { useState, useEffect, useCallback } from 'react'
import { useAuthState } from './hooks/useAuthState.ts'
import { sendMessage } from './hooks/useMessaging.ts'
import SetupScreen from './components/SetupScreen.tsx'
import UnlockScreen from './components/UnlockScreen.tsx'
import ProfileSelector from './components/ProfileSelector.tsx'
import FillButton from './components/FillButton.tsx'
import StatusIndicator from './components/StatusIndicator.tsx'
import type { ProfileListItem } from '../types/messages.ts'

export default function App() {
  const { authState, loading, error, unlock, lock, setup } = useAuthState()
  const [profiles, setProfiles] = useState<readonly ProfileListItem[]>([])
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null)
  const [fillLoading, setFillLoading] = useState(false)
  const [fillResult, setFillResult] = useState<{ filled: number; total: number } | null>(null)
  const [status, setStatus] = useState<'idle' | 'analyzing' | 'filling' | 'done' | 'error'>('idle')

  const loadProfiles = useCallback(async () => {
    try {
      const data = await sendMessage<readonly ProfileListItem[]>({ type: 'GET_PROFILES' })
      setProfiles(data)
      // Select default or first profile
      const defaultProfile = data.find((p) => p.isDefault) ?? data[0]
      if (defaultProfile) {
        setSelectedProfileId(defaultProfile.id)
      }
    } catch {
      // Profiles not available yet
    }
  }, [])

  useEffect(() => {
    if (authState === 'unlocked') {
      loadProfiles()
    }
  }, [authState, loadProfiles])

  async function handleFill() {
    if (!selectedProfileId) return

    setFillLoading(true)
    setFillResult(null)
    setStatus('analyzing')

    try {
      // Send trigger to active tab
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
      if (!tab?.id) {
        setStatus('error')
        return
      }

      await chrome.tabs.sendMessage(tab.id, {
        type: 'TRIGGER_AUTOFILL',
        profileId: selectedProfileId,
      })

      setStatus('done')
      setFillResult({ filled: 0, total: 0 }) // Updated by content script
    } catch {
      setStatus('error')
    } finally {
      setFillLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="w-80 p-4 text-center text-sm text-gray-500">
        Loading...
      </div>
    )
  }

  if (authState === 'needs_setup') {
    return (
      <div className="w-80">
        <SetupScreen onSetup={setup} />
      </div>
    )
  }

  if (authState === 'locked') {
    return (
      <div className="w-80">
        <UnlockScreen onUnlock={unlock} error={error} />
      </div>
    )
  }

  // Unlocked state
  return (
    <div className="w-80 p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold">AutoForm AI</h1>
        <div className="flex gap-2">
          <button
            onClick={() => chrome.runtime.openOptionsPage()}
            className="text-xs text-gray-500 hover:text-gray-700"
          >
            設定
          </button>
          <button
            onClick={lock}
            className="text-xs text-gray-500 hover:text-gray-700"
          >
            Lock
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-medium text-gray-600">Profile</label>
        <ProfileSelector
          profiles={profiles}
          selectedId={selectedProfileId}
          onSelect={setSelectedProfileId}
        />
      </div>

      <FillButton
        onClick={handleFill}
        loading={fillLoading}
        disabled={!selectedProfileId || profiles.length === 0}
        result={fillResult}
      />

      <StatusIndicator status={status} />
    </div>
  )
}
