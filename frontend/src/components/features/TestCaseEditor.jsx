import { useState } from 'react'
import Button from '@/components/common/Button'

function TestCaseRow({ tc, index, onChange, onRemove }) {
  return (
    <div
      style={{
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius)',
        padding: '0.75rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.5rem',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong style={{ fontSize: '0.875rem' }}>Test Case #{index + 1}</strong>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <label style={{ fontSize: '0.875rem', display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
            <input
              type="checkbox"
              checked={tc.is_public}
              onChange={(e) => onChange({ ...tc, is_public: e.target.checked })}
            />
            Public
          </label>
          <Button variant="danger" size="sm" onClick={onRemove}>Remove</Button>
        </div>
      </div>
      <div>
        <label style={{ fontSize: '0.75rem', fontWeight: 500 }}>Input (stdin)</label>
        <textarea
          value={tc.input}
          onChange={(e) => onChange({ ...tc, input: e.target.value })}
          rows={3}
          style={textareaStyle}
          placeholder="Leave empty if no input"
        />
      </div>
      <div>
        <label style={{ fontSize: '0.75rem', fontWeight: 500 }}>Expected Output</label>
        <textarea
          value={tc.expected_output}
          onChange={(e) => onChange({ ...tc, expected_output: e.target.value })}
          rows={3}
          style={textareaStyle}
          placeholder="Expected stdout"
        />
      </div>
    </div>
  )
}

export default function TestCaseEditor({ onSave, saving, initialCases }) {
  const [testCases, setTestCases] = useState(
    initialCases?.length
      ? initialCases.map((tc, i) => ({ input: tc.input, expected_output: tc.expected_output, is_public: tc.is_public, order_index: i }))
      : [{ input: '', expected_output: '', is_public: true, order_index: 0 }]
  )

  function addCase() {
    setTestCases([...testCases, { input: '', expected_output: '', is_public: false, order_index: testCases.length }])
  }

  function removeCase(i) {
    setTestCases(testCases.filter((_, idx) => idx !== i))
  }

  function updateCase(i, updated) {
    setTestCases(testCases.map((tc, idx) => (idx === i ? updated : tc)))
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {testCases.map((tc, i) => (
        <TestCaseRow
          key={i}
          index={i}
          tc={tc}
          onChange={(updated) => updateCase(i, updated)}
          onRemove={() => removeCase(i)}
        />
      ))}
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <Button variant="outline" size="sm" onClick={addCase}>+ Add Test Case</Button>
        <Button
          variant="primary"
          size="sm"
          disabled={saving || testCases.length === 0}
          onClick={() => onSave(testCases)}
        >
          {saving ? 'Saving…' : 'Save Version'}
        </Button>
      </div>
    </div>
  )
}

const textareaStyle = {
  width: '100%',
  fontFamily: 'monospace',
  fontSize: '0.8125rem',
  padding: '0.375rem 0.5rem',
  border: '1px solid var(--color-border)',
  borderRadius: 'var(--radius)',
  resize: 'vertical',
}
