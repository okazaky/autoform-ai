// AutoForm AI Options Page
// Auth check: locked → unlock screen, not setup → popup guidance, unlocked → settings tabs

import { useState, useCallback } from 'react'
import { useAuthState } from '../popup/hooks/useAuthState.ts'
import { useProfiles } from './hooks/useProfiles.ts'
import UnlockScreen from '../popup/components/UnlockScreen.tsx'
import ApiKeySection from './components/ApiKeySection.tsx'
import ProfileList from './components/ProfileList.tsx'
import ProfileForm from './components/ProfileForm.tsx'
import SmartImport from './components/SmartImport.tsx'
import { createEmptyProfile } from './utils/empty-profile.ts'
import type { Profile, Field } from '../types/profile.ts'
import type { ExtractedProfileData } from '../types/messages.ts'

type Tab = 'apikey' | 'profiles' | 'import'
type View = 'list' | 'create' | 'edit'

function isLockedError(err: unknown): boolean {
  return err instanceof Error && err.message === 'Locked'
}

// Apply extracted dot-notation data to a profile object
function applyExtractedData(profile: Profile, data: ExtractedProfileData): Profile {
  let result = { ...profile }

  for (const [dotKey, value] of Object.entries(data)) {
    const parts = dotKey.split('.')
    if (parts.length === 2) {
      const [section, field] = parts
      const sectionObj = result[section as keyof Profile]
      if (sectionObj && typeof sectionObj === 'object' && field in sectionObj) {
        result = {
          ...result,
          [section]: {
            ...sectionObj,
            [field]: { value, enabled: true } as Field<string>,
          },
        }
      }
    } else if (parts.length === 3) {
      // e.g. financial.bankAccount.bankName
      const [section, sub, field] = parts
      const sectionObj = result[section as keyof Profile] as unknown as Record<string, Record<string, Field<string>>>
      if (sectionObj && sub in sectionObj && typeof sectionObj[sub] === 'object') {
        result = {
          ...result,
          [section]: {
            ...sectionObj,
            [sub]: {
              ...sectionObj[sub],
              [field]: { value, enabled: true } as Field<string>,
            },
          },
        }
      }
    }
  }

  return { ...result, updatedAt: new Date().toISOString() }
}

export default function App() {
  const { authState, loading: authLoading, error: authError, unlock, refresh: refreshAuth } = useAuthState()
  const {
    profiles,
    loading: profilesLoading,
    createProfile,
    updateProfile,
    deleteProfile,
    getProfile,
    setDefaultProfile,
    refresh: refreshProfiles,
  } = useProfiles()

  const [activeTab, setActiveTab] = useState<Tab>('apikey')
  const [view, setView] = useState<View>('list')
  const [editingProfile, setEditingProfile] = useState<Profile | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  const handleLockedError = useCallback(() => {
    setSaveError(null)
    refreshAuth()
  }, [refreshAuth])

  const handleCreate = useCallback(() => {
    setSaveError(null)
    setEditingProfile(createEmptyProfile())
    setView('create')
  }, [])

  const handleEdit = useCallback(async (id: string) => {
    try {
      setSaveError(null)
      const profile = await getProfile(id)
      setEditingProfile(profile)
      setView('edit')
    } catch (err) {
      if (isLockedError(err)) return handleLockedError()
      setSaveError(err instanceof Error ? err.message : 'プロフィールの読み込みに失敗しました')
    }
  }, [getProfile, handleLockedError])

  const handleDelete = useCallback(async (id: string) => {
    try {
      setSaveError(null)
      await deleteProfile(id)
    } catch (err) {
      if (isLockedError(err)) return handleLockedError()
      setSaveError(err instanceof Error ? err.message : '削除に失敗しました')
    }
  }, [deleteProfile, handleLockedError])

  const handleSave = useCallback(async (profile: Profile) => {
    try {
      setSaveError(null)
      if (view === 'create') {
        await createProfile(profile)
      } else {
        await updateProfile(profile.id, profile)
      }
      setView('list')
      setEditingProfile(null)
    } catch (err) {
      if (isLockedError(err)) return handleLockedError()
      setSaveError(err instanceof Error ? err.message : '保存に失敗しました')
    }
  }, [view, createProfile, updateProfile, handleLockedError])

  const handleCancel = useCallback(() => {
    setSaveError(null)
    setView('list')
    setEditingProfile(null)
  }, [])

  const handleUnlock = useCallback(async (password: string) => {
    const ok = await unlock(password)
    if (ok) {
      refreshProfiles()
    }
    return ok
  }, [unlock, refreshProfiles])

  const handleImport = useCallback(async (profileId: string, data: ExtractedProfileData) => {
    try {
      const profile = await getProfile(profileId)
      const updated = applyExtractedData(profile, data)
      await updateProfile(profileId, updated)
      await refreshProfiles()
    } catch (err) {
      if (isLockedError(err)) {
        handleLockedError()
        throw new Error('セッションがロックされました。再度ログインしてください。')
      }
      throw err
    }
  }, [getProfile, updateProfile, refreshProfiles, handleLockedError])

  if (authLoading) {
    return (
      <div className="max-w-3xl mx-auto p-8 text-center text-gray-500">
        読み込み中...
      </div>
    )
  }

  if (authState === 'needs_setup') {
    return (
      <div className="max-w-3xl mx-auto p-8">
        <h1 className="text-2xl font-bold mb-4">AutoForm AI 設定</h1>
        <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-6">
          <p className="text-yellow-800">
            マスターパスワードが未設定です。ポップアップから初期設定を行ってください。
          </p>
          <p className="mt-2 text-sm text-yellow-600">
            ツールバーのAutoForm AIアイコンをクリックして設定を開始できます。
          </p>
        </div>
      </div>
    )
  }

  if (authState === 'locked') {
    return (
      <div className="max-w-md mx-auto p-8">
        <h1 className="text-2xl font-bold mb-4">AutoForm AI 設定</h1>
        <UnlockScreen onUnlock={handleUnlock} error={authError} />
      </div>
    )
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'apikey', label: 'APIキー設定' },
    { key: 'profiles', label: 'プロフィール管理' },
    { key: 'import', label: 'AIインポート' },
  ]

  return (
    <div className="max-w-3xl mx-auto p-8">
      <h1 className="text-2xl font-bold mb-6">AutoForm AI 設定</h1>

      {/* Tab navigation */}
      <div className="flex border-b mb-6">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => {
              setActiveTab(tab.key)
              setView('list')
              setEditingProfile(null)
              setSaveError(null)
            }}
            className={`px-6 py-3 text-sm font-medium border-b-2 -mb-px transition-colors ${
              activeTab === tab.key
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Error display */}
      {saveError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-red-700">{saveError}</p>
        </div>
      )}

      {/* API Key tab */}
      {activeTab === 'apikey' && <ApiKeySection />}

      {/* Profiles tab */}
      {activeTab === 'profiles' && (
        <>
          {profilesLoading ? (
            <div className="text-gray-500">読み込み中...</div>
          ) : view === 'list' ? (
            <ProfileList
              profiles={profiles}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onSetDefault={setDefaultProfile}
              onCreate={handleCreate}
            />
          ) : editingProfile ? (
            <ProfileForm
              profile={editingProfile}
              onSave={handleSave}
              onCancel={handleCancel}
              isNew={view === 'create'}
            />
          ) : null}
        </>
      )}

      {/* AI Import tab */}
      {activeTab === 'import' && (
        <SmartImport
          profiles={profiles}
          onImport={handleImport}
        />
      )}
    </div>
  )
}
