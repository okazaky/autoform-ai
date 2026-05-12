// API key management hook for Options page

import { useState, useEffect, useCallback } from 'react'
import { sendMessage } from '../../popup/hooks/useMessaging.ts'

export function useApiKey() {
  const [apiKey, setApiKeyState] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadApiKey = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const key = await sendMessage<string>({ type: 'GET_API_KEY' })
      setApiKeyState(key)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load API key')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadApiKey()
  }, [loadApiKey])

  const saveApiKey = useCallback(async (newKey: string): Promise<void> => {
    try {
      setSaving(true)
      setError(null)
      await sendMessage<null>({ type: 'SET_API_KEY', apiKey: newKey })
      setApiKeyState(newKey)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save API key')
      throw err
    } finally {
      setSaving(false)
    }
  }, [])

  return {
    apiKey,
    loading,
    saving,
    error,
    saveApiKey,
  }
}
