import Badge from '@/components/common/Badge'

export default function SubmissionResultTable({ results, publicTestCaseIds = new Set() }) {
  if (!results?.length) return <p style={{ color: 'var(--color-text-muted)' }}>No results yet.</p>

  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
      <thead>
        <tr style={{ background: '#f9fafb' }}>
          <th style={th}>#</th>
          <th style={th}>Status</th>
          <th style={th}>Runtime</th>
          <th style={th}>Actual Output</th>
          <th style={th}>Error</th>
        </tr>
      </thead>
      <tbody>
        {results.map((r, i) => {
          const isPublic = publicTestCaseIds.has(r.test_case_id)
          return (
            <tr key={r.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
              <td style={td}>{i + 1}</td>
              <td style={td}>
                <Badge color={r.passed ? 'green' : 'red'}>{r.passed ? 'Pass' : 'Fail'}</Badge>
              </td>
              <td style={td}>{r.runtime_ms}ms</td>
              <td style={{ ...td, fontFamily: 'monospace', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {isPublic ? (r.actual_output ?? '—') : '(hidden)'}
              </td>
              <td style={{ ...td, color: 'var(--color-danger)', fontFamily: 'monospace', maxWidth: '200px' }}>
                {r.error_output ? r.error_output.substring(0, 100) : '—'}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

const th = {
  padding: '0.5rem 0.75rem',
  textAlign: 'left',
  fontWeight: 600,
  borderBottom: '2px solid var(--color-border)',
}

const td = {
  padding: '0.5rem 0.75rem',
}
