// Auth state management hook

import { useState, useEffect, useCallback } from 'react'
import type { AuthState, AuthStateData } from '../../types/messages.ts'
import { sendMessage } from './useMessaging.ts'

export function useAuthState() {
  const [authState, setAuthState] = useState<AuthState>('locked')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchAuthState = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await sendMessage<AuthStateData>({ type: 'GET_AUTH_STATE' })
      setAuthState(data.state)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to get auth state')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAuthState()
  }, [fetchAuthState])

  const unlock = useCallback(async (password: string): Promise<boolean> => {
    try {
      setError(null)
      await sendMessage<AuthStateData>({ type: 'UNLOCK', password })
      setAuthState('unlocked')
      return true
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unlock failed')
      return false
    }
  }, [])

  const lock = useCallback(async () => {
    try {
      await sendMessage<AuthStateData>({ type: 'LOCK' })
      setAuthState('locked')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lock failed')
    }
  }, [])

  const setup = useCallback(async (password: string): Promise<boolean> => {
    try {
      setError(null)
      await sendMessage({ type: 'SETUP_MASTER_PASSWORD', password })
      setAuthState('unlocked')
      return true
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Setup failed')
      return false
    }
  }, [])

  return { authState, loading, error, unlock, lock, setup, refresh: fetchAuthState }
}
