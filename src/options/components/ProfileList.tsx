// Profile list with action buttons

import type { ProfileListItem } from '../../types/messages.ts'

interface ProfileListProps {
  readonly profiles: readonly ProfileListItem[]
  readonly onEdit: (id: string) => void
  readonly onDelete: (id: string) => void
  readonly onSetDefault: (id: string) => void
  readonly onCreate: () => void
}

export default function ProfileList({
  profiles,
  onEdit,
  onDelete,
  onSetDefault,
  onCreate,
}: ProfileListProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">プロフィール管理</h2>
        <button
          onClick={onCreate}
          className="rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
        >
          新規作成
        </button>
      </div>

      {profiles.length === 0 ? (
        <p className="text-sm text-gray-500">
          プロフィールがありません。「新規作成」から追加してください。
        </p>
      ) : (
        <div className="space-y-2">
          {profiles.map((profile) => (
            <div
              key={profile.id}
              className="flex items-center justify-between rounded border border-gray-200 p-3"
            >
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">{profile.name}</span>
                {profile.isDefault && (
                  <span className="rounded bg-blue-100 px-2 py-0.5 text-xs text-blue-700">
                    デフォルト
                  </span>
                )}
              </div>
              <div className="flex gap-1">
                {!profile.isDefault && (
                  <button
                    onClick={() => onSetDefault(profile.id)}
                    className="rounded px-2 py-1 text-xs text-gray-600 hover:bg-gray-100"
                  >
                    デフォルトに設定
                  </button>
                )}
                <button
                  onClick={() => onEdit(profile.id)}
                  className="rounded px-2 py-1 text-xs text-blue-600 hover:bg-blue-50"
                >
                  編集
                </button>
                <button
                  onClick={() => onDelete(profile.id)}
                  className="rounded px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                >
                  削除
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
