// Password unlock screen

import { useState } from 'react'

interface UnlockScreenProps {
  readonly onUnlock: (password: string) => Promise<boolean>
  readonly error?: string | null
}

export default function UnlockScreen({ onUnlock, error: externalError }: UnlockScreenProps) {
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!password) return

    setError('')
    setLoading(true)
    const success = await onUnlock(password)
    setLoading(false)

    if (!success) {
      setError('Invalid password')
      setPassword('')
    }
  }

  const displayError = error || externalError

  return (
    <div className="p-4">
      <h2 className="text-lg font-bold mb-1">AutoForm AI</h2>
      <p className="text-xs text-gray-500 mb-4">Enter master password to unlock</p>
      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          type="password"
          placeholder="Master password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full px-3 py-2 border rounded text-sm"
          autoFocus
          disabled={loading}
        />
        {displayError && <p className="text-red-500 text-xs">{displayError}</p>}
        <button
          type="submit"
          disabled={loading || !password}
          className="w-full bg-blue-600 text-white py-2 rounded text-sm hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? 'Unlocking...' : 'Unlock'}
        </button>
      </form>
    </div>
  )
}
