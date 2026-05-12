// Preview panel showing mapped fields before auto-fill
// Displays inside Shadow DOM for style isolation

import { useState } from 'react'
import type { FieldMapping } from '../../types/mapping.ts'

interface PreviewPanelProps {
  readonly mappings: readonly FieldMapping[]
  readonly onConfirm: (selectedMappings: readonly FieldMapping[]) => void
  readonly onCancel: () => void
}

function confidenceColor(confidence: number): string {
  if (confidence >= 0.8) return '#22c55e' // green
  if (confidence >= 0.5) return '#eab308' // yellow
  return '#ef4444' // red
}

export default function PreviewPanel({
  mappings,
  onConfirm,
  onCancel,
}: PreviewPanelProps) {
  const [selected, setSelected] = useState<Set<string>>(
    new Set(mappings.map((m) => m.fieldId)),
  )

  function toggleField(fieldId: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(fieldId)) {
        next.delete(fieldId)
      } else {
        next.add(fieldId)
      }
      return next
    })
  }

  function handleConfirm() {
    const selectedMappings = mappings.filter((m) => selected.has(m.fieldId))
    onConfirm(selectedMappings)
  }

  const panelStyle: React.CSSProperties = {
    position: 'fixed',
    top: '16px',
    right: '16px',
    width: '360px',
    maxHeight: '80vh',
    background: '#fff',
    borderRadius: '12px',
    boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
    fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif',
    fontSize: '13px',
    zIndex: 2147483647,
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  }

  const headerStyle: React.CSSProperties = {
    padding: '12px 16px',
    background: '#2563eb',
    color: '#fff',
    fontWeight: 600,
    fontSize: '14px',
  }

  const listStyle: React.CSSProperties = {
    flex: 1,
    overflowY: 'auto',
    padding: '8px 0',
  }

  const rowStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    padding: '8px 16px',
    gap: '8px',
    borderBottom: '1px solid #f1f1f1',
  }

  const footerStyle: React.CSSProperties = {
    padding: '12px 16px',
    display: 'flex',
    gap: '8px',
    borderTop: '1px solid #e5e7eb',
  }

  const btnPrimary: React.CSSProperties = {
    flex: 1,
    padding: '8px',
    background: '#2563eb',
    color: '#fff',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: 500,
  }

  const btnSecondary: React.CSSProperties = {
    flex: 1,
    padding: '8px',
    background: '#f3f4f6',
    color: '#374151',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '13px',
  }

  return (
    <div style={panelStyle}>
      <div style={headerStyle}>
        AutoForm AI - Preview ({selected.size}/{mappings.length} fields)
      </div>

      <div style={listStyle}>
        {mappings.map((mapping) => (
          <div key={mapping.fieldId} style={rowStyle}>
            <input
              type="checkbox"
              checked={selected.has(mapping.fieldId)}
              onChange={() => toggleField(mapping.fieldId)}
              style={{ flexShrink: 0 }}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {mapping.profileKey}
              </div>
              <div style={{ color: '#6b7280', fontSize: '11px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {mapping.value || '(empty)'}
              </div>
            </div>
            <span
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                background: confidenceColor(mapping.confidence),
                flexShrink: 0,
              }}
              title={`Confidence: ${Math.round(mapping.confidence * 100)}%`}
            />
          </div>
        ))}
      </div>

      <div style={footerStyle}>
        <button style={btnSecondary} onClick={onCancel}>
          Cancel
        </button>
        <button
          style={btnPrimary}
          onClick={handleConfirm}
          disabled={selected.size === 0}
        >
          Fill {selected.size} Fields
        </button>
      </div>
    </div>
  )
}
