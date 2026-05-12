// Profile CRUD hook for Options page

import { useState, useEffect, useCallback } from 'react'
import { sendMessage } from '../../popup/hooks/useMessaging.ts'
import type { Profile } from '../../types/profile.ts'
import type { ProfileListItem } from '../../types/messages.ts'

export function useProfiles() {
  const [profiles, setProfiles] = useState<readonly ProfileListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadProfiles = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await sendMessage<readonly ProfileListItem[]>({ type: 'GET_PROFILES' })
      setProfiles(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load profiles')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadProfiles()
  }, [loadProfiles])

  const createProfile = useCallback(async (profile: Profile): Promise<Profile> => {
    const created = await sendMessage<Profile>({ type: 'CREATE_PROFILE', profile })
    await loadProfiles()
    return created
  }, [loadProfiles])

  const updateProfile = useCallback(async (id: string, updates: Partial<Profile>): Promise<Profile> => {
    const updated = await sendMessage<Profile>({ type: 'UPDATE_PROFILE', id, updates })
    await loadProfiles()
    return updated
  }, [loadProfiles])

  const deleteProfile = useCallback(async (id: string): Promise<void> => {
    await sendMessage<null>({ type: 'DELETE_PROFILE', id })
    await loadProfiles()
  }, [loadProfiles])

  const getProfile = useCallback(async (id: string): Promise<Profile> => {
    return sendMessage<Profile>({ type: 'GET_PROFILE', id })
  }, [])

  const setDefaultProfile = useCallback(async (id: string): Promise<void> => {
    await sendMessage<null>({ type: 'SET_DEFAULT_PROFILE', id })
    await loadProfiles()
  }, [loadProfiles])

  return {
    profiles,
    loading,
    error,
    createProfile,
    updateProfile,
    deleteProfile,
    getProfile,
    setDefaultProfile,
    refresh: loadProfiles,
  }
}
