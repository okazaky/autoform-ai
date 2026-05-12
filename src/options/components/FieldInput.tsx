// Reusable field input with label, value, and enabled toggle
// Supports text input and select dropdown variants

import type { Field } from '../../types/profile.ts'

interface FieldInputProps {
  readonly label: string
  readonly field: Field<string>
  readonly onChange: (field: Field<string>) => void
  readonly type?: 'text' | 'email' | 'tel'
  readonly placeholder?: string
}

interface FieldSelectProps {
  readonly label: string
  readonly field: Field<string>
  readonly onChange: (field: Field<string>) => void
  readonly options: readonly { value: string; label: string }[]
}

export default function FieldInput({ label, field, onChange, type = 'text', placeholder }: FieldInputProps) {
  return (
    <div className="flex items-center gap-3 py-1">
      <input
        type="checkbox"
        checked={field.enabled}
        onChange={(e) => onChange({ ...field, enabled: e.target.checked })}
        className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 shrink-0"
      />
      <label className="w-36 text-sm font-medium text-gray-600 shrink-0">{label}</label>
      <input
        type={type}
        value={field.value}
        disabled={!field.enabled}
        placeholder={placeholder}
        onChange={(e) => onChange({ ...field, value: e.target.value })}
        className="flex-1 rounded-lg border border-gray-300 px-3 py-2.5 text-sm
          focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20
          disabled:bg-gray-50 disabled:text-gray-400 disabled:border-gray-200
          transition-colors"
      />
    </div>
  )
}

export function FieldSelect({ label, field, onChange, options }: FieldSelectProps) {
  return (
    <div className="flex items-center gap-3 py-1">
      <input
        type="checkbox"
        checked={field.enabled}
        onChange={(e) => onChange({ ...field, enabled: e.target.checked })}
        className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 shrink-0"
      />
      <label className="w-36 text-sm font-medium text-gray-600 shrink-0">{label}</label>
      <select
        value={field.value}
        disabled={!field.enabled}
        onChange={(e) => onChange({ ...field, value: e.target.value })}
        className="flex-1 rounded-lg border border-gray-300 px-3 py-2.5 text-sm
          focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20
          disabled:bg-gray-50 disabled:text-gray-400 disabled:border-gray-200
          transition-colors"
      >
        <option value="">選択してください</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
    </div>
  )
}

// Birthday picker with year/month/day selects
export function BirthdayField({
  label,
  field,
  onChange,
}: {
  label: string
  field: Field<string>
  onChange: (field: Field<string>) => void
}) {
  // Parse stored value (YYYY-MM-DD)
  const parts = field.value.split('-')
  const year = parts[0] ?? ''
  const month = parts[1] ?? ''
  const day = parts[2] ?? ''

  function update(y: string, m: string, d: string) {
    const value = y && m && d ? `${y}-${m}-${d}` : [y, m, d].filter(Boolean).join('-')
    onChange({ ...field, value })
  }

  const currentYear = new Date().getFullYear()
  const years = Array.from({ length: 100 }, (_, i) => String(currentYear - i))
  const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'))
  const days = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'))

  const selectClass = `rounded-lg border border-gray-300 px-2 py-2.5 text-sm
    focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20
    disabled:bg-gray-50 disabled:text-gray-400 disabled:border-gray-200
    transition-colors`

  return (
    <div className="flex items-center gap-3 py-1">
      <input
        type="checkbox"
        checked={field.enabled}
        onChange={(e) => onChange({ ...field, enabled: e.target.checked })}
        className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 shrink-0"
      />
      <label className="w-36 text-sm font-medium text-gray-600 shrink-0">{label}</label>
      <div className="flex flex-1 gap-2">
        <select
          value={year}
          disabled={!field.enabled}
          onChange={(e) => update(e.target.value, month, day)}
          className={selectClass}
        >
          <option value="">年</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select
          value={month}
          disabled={!field.enabled}
          onChange={(e) => update(year, e.target.value, day)}
          className={selectClass}
        >
          <option value="">月</option>
          {months.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <select
          value={day}
          disabled={!field.enabled}
          onChange={(e) => update(year, month, e.target.value)}
          className={selectClass}
        >
          <option value="">日</option>
          {days.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      </div>
    </div>
  )
}
