import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { listSubmissions } from '@/services/submissions'
import { getProblem } from '@/services/problems'
import Layout from '@/components/common/Layout'
import Badge from '@/components/common/Badge'
import SubmissionResultTable from '@/components/features/SubmissionResultTable'
import LoadingSpinner from '@/components/common/LoadingSpinner'
import Button from '@/components/common/Button'
import { useState } from 'react'

function statusColor(s) {
  return s === 'done' ? 'green' : s === 'error' ? 'red' : 'yellow'
}

export default function SubmissionsPage() {
  const { id: problemId } = useParams()
  const [expanded, setExpanded] = useState(null)
  const { data: problem } = useQuery({ queryKey: ['problem', problemId], queryFn: () => getProblem(problemId) })
  const { data: submissions, isLoading } = useQuery({ queryKey: ['submissions', problemId], queryFn: () => listSubmissions(problemId) })

  return (
    <Layout>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700 }}>{problem?.title} — My Submissions</h1>
        <Link to={`/problems/${problemId}`}><Button variant="outline" size="sm">← Back to Problem</Button></Link>
      </div>
      {isLoading && <LoadingSpinner />}
      {submissions?.length === 0 && <p style={{ color: 'var(--color-text-muted)' }}>No submissions yet.</p>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        {submissions?.map((sub) => (
          <div key={sub.id} style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', background: 'var(--color-surface)' }}>
            <div style={{ padding: '0.75rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
              onClick={() => setExpanded(expanded === sub.id ? null : sub.id)}>
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                <Badge color={statusColor(sub.status)}>{sub.status}</Badge>
                {sub.is_best && <Badge color="blue">Best</Badge>}
                <span style={{ fontSize: '0.875rem' }}>{sub.language}</span>
                <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{new Date(sub.submitted_at).toLocaleString()}</span>
              </div>
              <span style={{ fontSize: '0.75rem', color: 'var(--color-primary)' }}>{expanded === sub.id ? '▲ Hide' : '▼ Details'}</span>
            </div>
            {expanded === sub.id && (
              <div style={{ padding: '0 1rem 1rem', borderTop: '1px solid var(--color-border)' }}>
                <SubmissionResultTable results={sub.results} />
              </div>
            )}
          </div>
        ))}
      </div>
    </Layout>
  )
}
