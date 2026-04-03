import { Link } from 'react-router-dom'
import Badge from '@/components/common/Badge'

export default function ProblemCard({ problem }) {
  const now = new Date()
  const deadline = problem.deadline ? new Date(problem.deadline) : null
  const isPast = deadline && deadline < now

  return (
    <Link to={`/problems/${problem.id}`} style={{ textDecoration: 'none' }}>
      <div
        style={{
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius)',
          padding: '1rem 1.25rem',
          boxShadow: 'var(--shadow)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <div>
          <h4 style={{ margin: '0 0 0.25rem', color: 'var(--color-text)' }}>{problem.title}</h4>
          {deadline && (
            <p style={{ margin: 0, fontSize: '0.75rem', color: isPast ? 'var(--color-danger)' : 'var(--color-text-muted)' }}>
              {isPast ? 'Deadline passed: ' : 'Due: '}
              {deadline.toLocaleString()}
            </p>
          )}
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {!problem.is_published && <Badge color="yellow">Draft</Badge>}
          {problem.allowed_languages?.map((lang) => (
            <Badge key={lang} color="blue">{lang}</Badge>
          ))}
        </div>
      </div>
    </Link>
  )
}
