import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

const preStyle = { margin: 0, padding: '0.5rem', background: '#f9fafb', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', fontFamily: 'monospace', fontSize: '0.8125rem', whiteSpace: 'pre-wrap', minHeight: '2rem' }
import { getProblem } from '@/services/problems'
import { listTestCases, activateVersion } from '@/services/testCases'
import { submitCode, getSubmission, listSubmissions } from '@/services/submissions'
import { getProblemLeaderboard } from '@/services/leaderboard'
import { displayStatus, isFinished } from '@/utils/submission'
import { getErrorMessage } from '@/utils/errors'
import { useAuthStore } from '@/store/authStore'
import Layout from '@/components/common/Layout'
import CodeEditor from '@/components/features/CodeEditor'
import SubmissionResultTable from '@/components/features/SubmissionResultTable'
import Button from '@/components/common/Button'
import Badge from '@/components/common/Badge'
import ErrorMessage from '@/components/common/ErrorMessage'
import LoadingSpinner from '@/components/common/LoadingSpinner'

function VersionPanel({ version, isCurrent, onActivate, activating }) {
  const [expanded, setExpanded] = useState(isCurrent)

  return (
    <div style={{ border: `1px solid ${isCurrent ? 'var(--color-primary)' : 'var(--color-border)'}`, borderRadius: 'var(--radius)', marginBottom: '0.75rem', overflow: 'hidden' }}>
      {/* Version header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.625rem 1rem', background: isCurrent ? '#eff6ff' : '#f9fafb', cursor: 'pointer' }}
        onClick={() => setExpanded((v) => !v)}>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <strong style={{ fontSize: '0.875rem' }}>Version {version.version_number}</strong>
          {isCurrent && <Badge color="blue">Current</Badge>}
          <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
            {version.test_cases.length} case{version.test_cases.length !== 1 ? 's' : ''} · {version.test_cases.filter(tc => tc.is_public).length} public
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
            {new Date(version.created_at).toLocaleString()}
          </span>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }} onClick={(e) => e.stopPropagation()}>
          {!isCurrent && (
            <Button size="sm" onClick={() => onActivate(version.id)} disabled={activating}>
              {activating ? 'Publishing…' : 'Use This Version'}
            </Button>
          )}
          <span style={{ fontSize: '0.75rem', color: 'var(--color-primary)', minWidth: '3rem', textAlign: 'right' }}>
            {expanded ? '▲ Hide' : '▼ Show'}
          </span>
        </div>
      </div>

      {/* Test cases */}
      {expanded && (
        <div style={{ padding: '0.75rem 1rem' }}>
          {version.test_cases.map((tc, i) => (
            <div key={tc.id} style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', padding: '0.75rem', marginBottom: '0.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <strong style={{ fontSize: '0.8125rem' }}>Test Case #{i + 1}</strong>
                <Badge color={tc.is_public ? 'green' : 'gray'}>{tc.is_public ? 'Public' : 'Hidden'}</Badge>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                <div>
                  <div style={{ fontSize: '0.75rem', fontWeight: 500, marginBottom: '0.2rem' }}>Input</div>
                  <pre style={preStyle}>{tc.input || '(none)'}</pre>
                </div>
                <div>
                  <div style={{ fontSize: '0.75rem', fontWeight: 500, marginBottom: '0.2rem' }}>Expected Output</div>
                  <pre style={preStyle}>{tc.expected_output}</pre>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function TeacherView({ problem, id }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [activatingId, setActivatingId] = useState(null)
  const { data: versions } = useQuery({ queryKey: ['test-cases', id], queryFn: () => listTestCases(id) })

  const sortedVersions = Array.isArray(versions) ? [...versions].sort((a, b) => b.version_number - a.version_number) : []
  const currentVersion = sortedVersions[0] ?? null

  async function handleActivate(versionId) {
    setActivatingId(versionId)
    try {
      await activateVersion(id, versionId)
      qc.invalidateQueries({ queryKey: ['test-cases', id] })
    } finally {
      setActivatingId(null)
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <button
          onClick={() => navigate(`/classes/${problem.class_id}`)}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-primary)', fontSize: '0.875rem', padding: 0 }}
        >
          ← Back to Class
        </button>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <Link to={`/problems/${id}/test-cases/edit`}><Button variant="outline" size="sm">Edit Test Cases</Button></Link>
          <Link to={`/problems/${id}/student-submissions`}><Button variant="outline" size="sm">View Student Submissions</Button></Link>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
        <Badge color={problem.is_published ? 'green' : 'yellow'}>{problem.is_published ? 'Published' : 'Draft'}</Badge>
        {problem.allowed_languages?.map((l) => <Badge key={l} color="blue">{l}</Badge>)}
      </div>
      <p style={{ marginBottom: '1.5rem', whiteSpace: 'pre-wrap' }}>{problem.description}</p>
      {problem.constraints && (
        <p style={{ color: 'var(--color-text-muted)', marginBottom: '1.5rem' }}><strong>Constraints:</strong> {problem.constraints}</p>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
        <h2 style={{ fontSize: '1.125rem', fontWeight: 600, margin: 0 }}>Test Case Versions</h2>
        <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
          {sortedVersions.length} version{sortedVersions.length !== 1 ? 's' : ''}
        </span>
      </div>

      {sortedVersions.length === 0 && (
        <div style={{ padding: '1.5rem', border: '1px dashed var(--color-border)', borderRadius: 'var(--radius)', textAlign: 'center', color: 'var(--color-text-muted)' }}>
          <p style={{ marginBottom: '0.75rem' }}>No test cases yet.</p>
          <Link to={`/problems/${id}/test-cases/edit`}><Button size="sm">+ Add Test Cases</Button></Link>
        </div>
      )}

      {sortedVersions.map((v) => (
        <VersionPanel
          key={v.id}
          version={v}
          isCurrent={v.id === currentVersion?.id}
          onActivate={handleActivate}
          activating={activatingId === v.id}
        />
      ))}
    </div>
  )
}

function StudentView({ problem, id }) {
  const qc = useQueryClient()
  const [language, setLanguage] = useState(problem.allowed_languages?.[0] ?? 'python')
  const [code, setCode] = useState('')
  const [pendingId, setPendingId] = useState(null)
  const [expandedId, setExpandedId] = useState(null)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const { data: testCases } = useQuery({ queryKey: ['test-cases', id], queryFn: () => listTestCases(id) })
  const { data: allSubmissions } = useQuery({ queryKey: ['submissions', id], queryFn: () => listSubmissions(id), staleTime: 30_000 })
  const { data: leaderboard } = useQuery({ queryKey: ['problem-leaderboard', id], queryFn: () => getProblemLeaderboard(id) })

  // Poll the pending submission until it finishes, then refresh the list
  const { data: pendingSub } = useQuery({
    queryKey: ['submission', pendingId],
    queryFn: async () => {
      const sub = await getSubmission(pendingId)
      if (isFinished(sub)) {
        qc.invalidateQueries({ queryKey: ['submissions', id] })
        qc.invalidateQueries({ queryKey: ['problem-leaderboard', id] })
      }
      return sub
    },
    enabled: !!pendingId,
    refetchInterval: (query) => (isFinished(query.state.data) ? false : 2000),
  })

  async function handleSubmit() {
    setError('')
    setSubmitting(true)
    try {
      const sub = await submitCode(id, language, code)
      setPendingId(sub.id)
      setExpandedId(sub.id)
      qc.invalidateQueries({ queryKey: ['submissions', id] })
    } catch (err) {
      setError(getErrorMessage(err, 'Submission failed.'))
    } finally {
      setSubmitting(false)
    }
  }

  const publicIds = new Set((testCases ?? []).filter((tc) => tc.is_public).map((tc) => tc.id))

  const bestSub = allSubmissions?.find((s) => s.is_best)
  const myEntry = leaderboard?.find((e) => bestSub && e.student_id === bestSub.student_id)
  const totalParticipants = leaderboard?.filter((e) => e.status !== 'no_submission').length ?? 0

  return (
    <div>
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
        {problem.allowed_languages?.map((l) => <Badge key={l} color="blue">{l}</Badge>)}
        {problem.deadline && <Badge color="gray">Due: {new Date(problem.deadline).toLocaleString()}</Badge>}
      </div>
      <p style={{ marginBottom: '1.5rem', whiteSpace: 'pre-wrap' }}>{problem.description}</p>
      {problem.constraints && <p style={{ color: 'var(--color-text-muted)', marginBottom: '1.5rem' }}><strong>Constraints:</strong> {problem.constraints}</p>}

      {testCases && testCases.filter((tc) => tc.is_public).length > 0 && (
        <div style={{ marginBottom: '1.5rem' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.5rem' }}>Example Test Cases</h3>
          {testCases.filter((tc) => tc.is_public).map((tc) => (
            <div key={tc.id} style={{ background: '#f9fafb', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', padding: '0.75rem', marginBottom: '0.5rem', fontFamily: 'monospace', fontSize: '0.8125rem' }}>
              <strong>Input:</strong> <pre style={{ margin: '0.25rem 0' }}>{tc.input || '(none)'}</pre>
              <strong>Output:</strong> <pre style={{ margin: '0.25rem 0' }}>{tc.expected_output}</pre>
            </div>
          ))}
        </div>
      )}

      <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.5rem' }}>Submit Solution</h3>
      <div style={{ marginBottom: '0.5rem' }}>
        <label style={{ fontSize: '0.875rem', fontWeight: 500, marginRight: '0.5rem' }}>Language:</label>
        <select value={language} onChange={(e) => setLanguage(e.target.value)} style={{ padding: '0.25rem 0.5rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)' }}>
          {problem.allowed_languages?.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      </div>
      <CodeEditor value={code} onChange={setCode} language={language} />
      <div style={{ marginTop: '0.75rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
        <Button onClick={handleSubmit} disabled={submitting || !code.trim()}>{submitting ? 'Submitting…' : 'Submit'}</Button>
      </div>
      <ErrorMessage message={error} />

      {/* Personal stats */}
      {allSubmissions && allSubmissions.length > 0 && (
        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.25rem', flexWrap: 'wrap' }}>
          <MiniStat label="Submissions" value={allSubmissions.length} />
          <MiniStat label="Best Status" value={bestSub ? displayStatus(bestSub).label : '—'} />
          {myEntry && myEntry.status !== 'no_submission' && (
            <>
              <MiniStat label="Tests Passed" value={`${myEntry.tests_passed}/${myEntry.total_tests}`} />
              <MiniStat label="Your Rank" value={`#${myEntry.rank}`} sub={`of ${totalParticipants}`} />
            </>
          )}
        </div>
      )}

      {/* Leaderboard */}
      {leaderboard && leaderboard.length > 0 && (
        <div style={{ marginTop: '2rem' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.75rem' }}>Leaderboard</h3>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ background: '#f9fafb' }}>
                <th style={lth}>Rank</th>
                <th style={lth}>Student</th>
                <th style={lth}>Tests Passed</th>
                <th style={lth}>Runtime</th>
                <th style={lth}>Score</th>
              </tr>
            </thead>
            <tbody>
              {leaderboard.map((entry) => {
                const isMe = myEntry && entry.student_id === myEntry.student_id
                return (
                  <tr key={entry.student_id} style={{ borderBottom: '1px solid var(--color-border)', background: isMe ? '#eff6ff' : undefined }}>
                    <td style={{ ...ltd, fontWeight: entry.rank <= 3 ? 700 : 400 }}>
                      {entry.status === 'no_submission' ? '—' : entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : entry.rank === 3 ? '🥉' : entry.rank}
                    </td>
                    <td style={{ ...ltd, fontWeight: isMe ? 700 : 400 }}>
                      {entry.display_name}{isMe ? ' (you)' : ''}
                    </td>
                    <td style={ltd}>{entry.status === 'no_submission' ? '—' : `${entry.tests_passed}/${entry.total_tests}`}</td>
                    <td style={ltd}>{entry.status === 'no_submission' ? '—' : `${entry.best_runtime_ms}ms`}</td>
                    <td style={ltd}>{entry.score.toFixed(1)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Submissions history — always visible */}
      <div style={{ marginTop: '2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 600, margin: 0 }}>My Submissions</h3>
          <Link to={`/problems/${id}/submissions`} style={{ fontSize: '0.875rem', color: 'var(--color-primary)' }}>View full history →</Link>
        </div>

        {!allSubmissions && <LoadingSpinner />}
        {allSubmissions?.length === 0 && <p style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)' }}>No submissions yet.</p>}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {allSubmissions?.map((sub) => {
            const isPending = sub.id === pendingId && (pendingSub?.status === 'pending' || pendingSub?.status === 'running')
            const displayed = sub.id === pendingId && pendingSub ? pendingSub : sub
            const isExpanded = expandedId === sub.id
            const ds = displayStatus(displayed)

            return (
              <div key={sub.id} style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', background: 'var(--color-surface)' }}>
                <div
                  style={{ padding: '0.6rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                  onClick={() => setExpandedId(isExpanded ? null : sub.id)}
                >
                  <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                    {isPending
                      ? <><LoadingSpinner /><Badge color="yellow">running</Badge></>
                      : <Badge color={ds.color}>{ds.label}</Badge>
                    }
                    {displayed.is_best && <Badge color="blue">Best</Badge>}
                    <span style={{ fontSize: '0.8125rem' }}>{sub.language}</span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{new Date(sub.submitted_at).toLocaleString()}</span>
                  </div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-primary)' }}>{isExpanded ? '▲ Hide' : '▼ Details'}</span>
                </div>
                {isExpanded && displayed.status === 'done' && (
                  <div style={{ padding: '0 1rem 1rem', borderTop: '1px solid var(--color-border)' }}>
                    <div style={{ marginBottom: '1rem' }}>
                      <h4 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.5rem' }}>Submitted Code</h4>
                      <pre style={{ background: '#f9fafb', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', padding: '0.75rem', fontSize: '0.8125rem', overflowX: 'auto', whiteSpace: 'pre', margin: 0 }}>{displayed.code}</pre>
                    </div>
                    <SubmissionResultTable results={displayed.results} publicTestCaseIds={publicIds} />
                  </div>
                )}
                {isExpanded && displayed.status === 'error' && (
                  <div style={{ padding: '0.5rem 1rem 1rem', borderTop: '1px solid var(--color-border)', color: 'var(--color-danger)', fontSize: '0.875rem' }}>
                    Execution error — check the error output in the full history.
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

const lth = { padding: '0.4rem 0.75rem', textAlign: 'left', fontWeight: 600, borderBottom: '2px solid var(--color-border)' }
const ltd = { padding: '0.4rem 0.75rem' }

function MiniStat({ label, value, sub }) {
  return (
    <div style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', padding: '0.5rem 0.875rem', minWidth: '90px' }}>
      <div style={{ fontSize: '1.125rem', fontWeight: 700, lineHeight: 1 }}>{value}</div>
      <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '0.2rem' }}>{label}</div>
      {sub && <div style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>{sub}</div>}
    </div>
  )
}

export default function ProblemPage() {
  const { id } = useParams()
  const user = useAuthStore((s) => s.user)
  const { data: problem, isLoading } = useQuery({ queryKey: ['problem', id], queryFn: () => getProblem(id) })

  return (
    <Layout>
      {isLoading && <LoadingSpinner />}
      {problem && (
        <>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '1.5rem' }}>{problem.title}</h1>
          {user?.role === 'teacher' ? <TeacherView problem={problem} id={id} /> : <StudentView problem={problem} id={id} />}
        </>
      )}
    </Layout>
  )
}
