// Status indicator for fill results

interface StatusIndicatorProps {
  readonly status: 'idle' | 'analyzing' | 'filling' | 'done' | 'error'
  readonly message?: string
}

const STATUS_CONFIG = {
  idle: { color: 'bg-gray-400', text: 'Ready' },
  analyzing: { color: 'bg-yellow-400', text: 'Analyzing form...' },
  filling: { color: 'bg-blue-400', text: 'Filling fields...' },
  done: { color: 'bg-green-400', text: 'Complete' },
  error: { color: 'bg-red-400', text: 'Error' },
} as const

export default function StatusIndicator({ status, message }: StatusIndicatorProps) {
  const config = STATUS_CONFIG[status]

  return (
    <div className="flex items-center gap-2 text-xs text-gray-600">
      <span className={`w-2 h-2 rounded-full ${config.color}`} />
      <span>{message || config.text}</span>
    </div>
  )
}
