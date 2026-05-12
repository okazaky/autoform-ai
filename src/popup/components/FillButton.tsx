// Auto-fill trigger button with loading/result state

interface FillButtonProps {
  readonly onClick: () => void
  readonly loading: boolean
  readonly disabled: boolean
  readonly result?: { filled: number; total: number } | null
}

export default function FillButton({
  onClick,
  loading,
  disabled,
  result,
}: FillButtonProps) {
  return (
    <div className="space-y-2">
      <button
        onClick={onClick}
        disabled={disabled || loading}
        className="w-full bg-green-600 text-white py-2 rounded text-sm font-medium hover:bg-green-700 disabled:opacity-50"
      >
        {loading ? 'Filling...' : 'Auto-Fill Form'}
      </button>
      {result && (
        <p className="text-xs text-center text-gray-600">
          Filled {result.filled}/{result.total} fields
        </p>
      )}
    </div>
  )
}
