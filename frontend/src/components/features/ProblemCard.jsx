import { Link } from 'react-router-dom'
import Badge from '@/components/common/Badge'

export default function ProblemCard({ problem, stats, totalStudents, submittedCount }) {
  const now = new Date()
  const deadline = problem.deadline ? new Date(problem.deadline) : null
  const isPast = deadline && deadline < now

  return (
    <Link to={`/problems/${problem.id}`} style={{ textDecoration: 'none' }}>
      <div style={{
        background: 'var(--color-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius)',
        padding: '1rem 1.25rem',
        boxShadow: 'var(--shadow)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h4 style={{ margin: '0 0 0.25rem', color: 'var(--color-text)' }}>{problem.title}</h4>
            {deadline && (
              <p style={{ margin: 0, fontSize: '0.75rem', color: isPast ? 'var(--color-danger)' : 'var(--color-text-muted)' }}>
                {isPast ? 'Deadline passed: ' : 'Due: '}
                {deadline.toLocaleString()}
              </p>
            )}

            {/* Student view: description + submission count */}
            {submittedCount !== undefined && (
              <>
                {problem.description && (
                  <p style={{ margin: '0.5rem 0 0', fontSize: '0.8125rem', color: 'var(--color-text-muted)', whiteSpace: 'pre-wrap',
                    overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                    {problem.description}
                  </p>
                )}
                <p style={{ margin: '0.4rem 0 0', fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                  <span style={{ fontWeight: 600, color: 'var(--color-primary)' }}>{submittedCount}</span> student{submittedCount !== 1 ? 's' : ''} submitted
                </p>
              </>
            )}

            {/* Teacher view: submitted / passed stats */}
            {stats && totalStudents > 0 && (
              <div style={{ display: 'flex', gap: '1rem', marginTop: '0.4rem' }}>
                <Stat label="Submitted" value={stats.students_submitted} total={totalStudents} color="var(--color-primary)" />
                <Stat label="Passed" value={stats.students_passed} total={totalStudents} color="var(--color-success, #16a34a)" />
              </div>
            )}
            {stats && totalStudents === 0 && (
              <p style={{ margin: '0.4rem 0 0', fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>No students enrolled</p>
            )}
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0, marginLeft: '1rem' }}>
            {!problem.is_published && <Badge color="yellow">Draft</Badge>}
            {problem.allowed_languages?.map((lang) => (
              <Badge key={lang} color="blue">{lang}</Badge>
            ))}
          </div>
        </div>
      </div>
    </Link>
  )
}

function Stat({ label, value, total, color }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0
  return (
    <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
      <span style={{ fontWeight: 600, color }}>{value}/{total}</span>
      {' '}{label} <span style={{ color: 'var(--color-text-muted)' }}>({pct}%)</span>
    </span>
  )
}
