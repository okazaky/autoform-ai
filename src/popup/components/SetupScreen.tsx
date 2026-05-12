// Initial master password setup screen

import { useState } from 'react'

interface SetupScreenProps {
  readonly onSetup: (password: string) => Promise<boolean>
}

export default function SetupScreen({ onSetup }: SetupScreenProps) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (password.length < 8) {
      setError('Password must be at least 8 characters')
      return
    }

    if (password !== confirm) {
      setError('Passwords do not match')
      return
    }

    setLoading(true)
    const success = await onSetup(password)
    setLoading(false)

    if (!success) {
      setError('Setup failed. Please try again.')
    }
  }

  return (
    <div className="p-4">
      <h2 className="text-lg font-bold mb-2">Setup Master Password</h2>
      <p className="text-xs text-gray-500 mb-4">
        This password encrypts all your profile data.
      </p>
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
        <input
          type="password"
          placeholder="Confirm password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className="w-full px-3 py-2 border rounded text-sm"
          disabled={loading}
        />
        {error && <p className="text-red-500 text-xs">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 text-white py-2 rounded text-sm hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? 'Setting up...' : 'Set Password'}
        </button>
      </form>
    </div>
  )
}
