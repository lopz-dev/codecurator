export default function CodeEditor({ value, onChange, language }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
      {language && (
        <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontFamily: 'monospace' }}>
          {language}
        </div>
      )}
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
        style={{
          fontFamily: "'Fira Code', 'Cascadia Code', 'Consolas', monospace",
          fontSize: '0.875rem',
          padding: '0.75rem',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius)',
          background: '#1e1e1e',
          color: '#d4d4d4',
          minHeight: '300px',
          resize: 'vertical',
          tabSize: 4,
          width: '100%',
          lineHeight: 1.5,
        }}
        onKeyDown={(e) => {
          // Insert tab as spaces
          if (e.key === 'Tab') {
            e.preventDefault()
            const start = e.target.selectionStart
            const end = e.target.selectionEnd
            const newValue = value.substring(0, start) + '    ' + value.substring(end)
            onChange(newValue)
            setTimeout(() => {
              e.target.selectionStart = e.target.selectionEnd = start + 4
            }, 0)
          }
        }}
      />
    </div>
  )
}
