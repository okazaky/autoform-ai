// Profile dropdown selector

import type { ProfileListItem } from '../../types/messages.ts'

interface ProfileSelectorProps {
  readonly profiles: readonly ProfileListItem[]
  readonly selectedId: string | null
  readonly onSelect: (id: string) => void
}

export default function ProfileSelector({
  profiles,
  selectedId,
  onSelect,
}: ProfileSelectorProps) {
  if (profiles.length === 0) {
    return (
      <p className="text-xs text-gray-500 italic">
        No profiles yet. Create one in settings.
      </p>
    )
  }

  return (
    <select
      value={selectedId || ''}
      onChange={(e) => onSelect(e.target.value)}
      className="w-full px-3 py-2 border rounded text-sm bg-white"
    >
      {profiles.map((profile) => (
        <option key={profile.id} value={profile.id}>
          {profile.name}
          {profile.isDefault ? ' (default)' : ''}
        </option>
      ))}
    </select>
  )
}
