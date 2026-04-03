export default function LeaderboardTable({ entries }) {
  if (!entries?.length) {
    return <p style={{ color: 'var(--color-text-muted)' }}>No data yet.</p>
  }

  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
      <thead>
        <tr style={{ background: '#f9fafb' }}>
          <th style={th}>Rank</th>
          <th style={th}>Student</th>
          <th style={th}>Problems Solved</th>
          <th style={th}>Total Runtime</th>
          <th style={th}>Score</th>
        </tr>
      </thead>
      <tbody>
        {entries.map((entry) => (
          <tr key={entry.student_id} style={{ borderBottom: '1px solid var(--color-border)' }}>
            <td style={{ ...td, fontWeight: entry.rank <= 3 ? 700 : 400 }}>
              {entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : entry.rank === 3 ? '🥉' : entry.rank}
            </td>
            <td style={td}>{entry.display_name}</td>
            <td style={td}>{entry.problems_solved}</td>
            <td style={td}>{entry.total_runtime_ms}ms</td>
            <td style={td}>{entry.final_score.toFixed(1)}</td>
          </tr>
        ))}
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
