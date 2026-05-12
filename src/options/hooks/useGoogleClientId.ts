// Google OAuth Client ID management hook for Options page

import { useState, useEffect, useCallback } from 'react'
import { sendMessage } from '../../popup/hooks/useMessaging.ts'

export function useGoogleClientId() {
  const [clientId, setClientIdState] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadClientId = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const id = await sendMessage<string>({ type: 'GET_GOOGLE_CLIENT_ID' })
      setClientIdState(id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Google Client ID')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadClientId()
  }, [loadClientId])

  const saveClientId = useCallback(async (newId: string): Promise<void> => {
    try {
      setSaving(true)
      setError(null)
      await sendMessage<null>({ type: 'SET_GOOGLE_CLIENT_ID', clientId: newId })
      setClientIdState(newId)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save Google Client ID')
      throw err
    } finally {
      setSaving(false)
    }
  }, [])

  return {
    clientId,
    loading,
    saving,
    error,
    saveClientId,
  }
}
