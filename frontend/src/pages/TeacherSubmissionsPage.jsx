import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { getProblem } from '@/services/problems'
import { listSubmissions } from '@/services/submissions'
import { getProblemLeaderboard } from '@/services/leaderboard'
import { displayStatus } from '@/utils/submission'
import Layout from '@/components/common/Layout'
import Badge from '@/components/common/Badge'
import SubmissionResultTable from '@/components/features/SubmissionResultTable'
import LoadingSpinner from '@/components/common/LoadingSpinner'
import ErrorMessage from '@/components/common/ErrorMessage'
import Button from '@/components/common/Button'

const STATUS_COLOR = { passed: 'green', partial: 'yellow', failed: 'red', no_submission: 'gray' }
const STATUS_LABEL = { passed: 'Passed', partial: 'Partial', failed: 'Failed', no_submission: 'No submission' }

function ProblemLeaderboard({ problemId }) {
  const { data: entries, isLoading, isError } = useQuery({
    queryKey: ['problem-leaderboard', problemId],
    queryFn: () => getProblemLeaderboard(problemId),
  })

  if (isLoading) return <LoadingSpinner />
  if (isError) return <ErrorMessage message="Failed to load leaderboard." />
  if (!entries?.length) return <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>No submissions yet.</p>

  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
      <thead>
        <tr style={{ background: '#f9fafb' }}>
          <th style={th}>Rank</th>
          <th style={th}>Student</th>
          <th style={th}>Status</th>
          <th style={th}>Tests Passed</th>
          <th style={th}>Runtime</th>
          <th style={th}>Score</th>
        </tr>
      </thead>
      <tbody>
        {entries.map((entry) => (
          <tr key={entry.student_id} style={{ borderBottom: '1px solid var(--color-border)' }}>
            <td style={{ ...td, fontWeight: entry.rank <= 3 ? 700 : 400 }}>
              {entry.status === 'no_submission' ? '—' : entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : entry.rank === 3 ? '🥉' : entry.rank}
            </td>
            <td style={{ ...td, fontWeight: 500 }}>{entry.display_name}</td>
            <td style={td}><Badge color={STATUS_COLOR[entry.status]}>{STATUS_LABEL[entry.status]}</Badge></td>
            <td style={td}>
              {entry.status === 'no_submission' ? '—' : `${entry.tests_passed} / ${entry.total_tests}`}
            </td>
            <td style={td}>{entry.status === 'no_submission' ? '—' : `${entry.best_runtime_ms}ms`}</td>
            <td style={td}>{entry.score.toFixed(1)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function SubmissionsList({ problemId }) {
  const [expanded, setExpanded] = useState(null)
  const [studentFilter, setStudentFilter] = useState('')
  const { data: submissions, isLoading, isError } = useQuery({
    queryKey: ['teacher-submissions', problemId],
    queryFn: () => listSubmissions(problemId),
  })

  const students = submissions
    ? [...new Map(submissions.map((s) => [s.student_id, s.student_name])).entries()]
    : []

  const filtered = studentFilter
    ? submissions?.filter((s) => s.student_id === studentFilter)
    : submissions

  if (isLoading) return <LoadingSpinner />
  if (isError) return <ErrorMessage message="Failed to load submissions." />

  return (
    <>
      {students.length > 0 && (
        <div style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <label style={{ fontSize: '0.875rem', fontWeight: 500 }}>Filter by student:</label>
          <select
            value={studentFilter}
            onChange={(e) => setStudentFilter(e.target.value)}
            style={{ padding: '0.25rem 0.5rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', fontSize: '0.875rem' }}
          >
            <option value="">All students ({submissions?.length} submissions)</option>
            {students.map(([id, name]) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>
        </div>
      )}

      {filtered?.length === 0 && (
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>No submissions yet.</p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        {filtered?.map((sub) => {
          const ds = displayStatus(sub)
          const isExpanded = expanded === sub.id
          return (
            <div key={sub.id} style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', background: 'var(--color-surface)' }}>
              <div
                style={{ padding: '0.75rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                onClick={() => setExpanded(isExpanded ? null : sub.id)}
              >
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                  <Badge color={ds.color}>{ds.label}</Badge>
                  {sub.is_best && <Badge color="blue">Best</Badge>}
                  <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>{sub.student_name}</span>
                  <span style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)' }}>{sub.language}</span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{new Date(sub.submitted_at).toLocaleString()}</span>
                </div>
                <span style={{ fontSize: '0.75rem', color: 'var(--color-primary)' }}>{isExpanded ? '▲ Hide' : '▼ Details'}</span>
              </div>
              {isExpanded && (
                <div style={{ padding: '0 1rem 1rem', borderTop: '1px solid var(--color-border)' }}>
                  <div style={{ marginBottom: '1rem' }}>
                    <h4 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.5rem' }}>Submitted Code</h4>
                    <pre style={{ background: '#f9fafb', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', padding: '0.75rem', fontSize: '0.8125rem', overflowX: 'auto', whiteSpace: 'pre', margin: 0 }}>{sub.code}</pre>
                  </div>
                  <SubmissionResultTable results={sub.results} />
                </div>
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}

const TABS = [{ id: 'leaderboard', label: 'Leaderboard' }, { id: 'submissions', label: 'All Submissions' }]

export default function TeacherSubmissionsPage() {
  const { id: problemId } = useParams()
  const [tab, setTab] = useState('leaderboard')
  const { data: problem } = useQuery({ queryKey: ['problem', problemId], queryFn: () => getProblem(problemId) })

  return (
    <Layout>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700 }}>{problem?.title} — Student Activity</h1>
        <Link to={`/problems/${problemId}`}><Button variant="outline" size="sm">← Back to Problem</Button></Link>
      </div>

      {problem?.description && (
        <p style={{ whiteSpace: 'pre-wrap', color: 'var(--color-text-muted)', marginBottom: '1.5rem' }}>{problem.description}</p>
      )}

      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', borderBottom: '1px solid var(--color-border)', paddingBottom: '0.5rem' }}>
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            style={{ padding: '0.375rem 0.75rem', border: 'none', borderRadius: 'var(--radius)', cursor: 'pointer', fontWeight: tab === t.id ? 700 : 400, background: tab === t.id ? 'var(--color-primary)' : 'transparent', color: tab === t.id ? '#fff' : 'var(--color-text)' }}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'leaderboard' && <ProblemLeaderboard problemId={problemId} />}
      {tab === 'submissions' && <SubmissionsList problemId={problemId} />}
    </Layout>
  )
}

const th = { padding: '0.5rem 0.75rem', textAlign: 'left', fontWeight: 600, borderBottom: '2px solid var(--color-border)' }
const td = { padding: '0.5rem 0.75rem' }
