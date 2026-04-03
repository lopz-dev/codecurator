import { useParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { getProblem } from '@/services/problems'
import { listTestCases, createVersion } from '@/services/testCases'
import { submitCode, getSubmission } from '@/services/submissions'
import { useAuthStore } from '@/store/authStore'
import Layout from '@/components/common/Layout'
import CodeEditor from '@/components/features/CodeEditor'
import TestCaseEditor from '@/components/features/TestCaseEditor'
import SubmissionResultTable from '@/components/features/SubmissionResultTable'
import Button from '@/components/common/Button'
import Badge from '@/components/common/Badge'
import ErrorMessage from '@/components/common/ErrorMessage'
import LoadingSpinner from '@/components/common/LoadingSpinner'

function TeacherView({ problem, id }) {
  const qc = useQueryClient()
  const { data: testCases } = useQuery({ queryKey: ['test-cases', id], queryFn: () => listTestCases(id) })
  const [saving, setSaving] = useState(false)

  async function handleSaveVersion(cases) {
    setSaving(true)
    try {
      await createVersion(id, cases)
      qc.invalidateQueries({ queryKey: ['test-cases', id] })
    } finally {
      setSaving(false)
    }
  }

  const latestVersion = Array.isArray(testCases) && testCases.length > 0 ? testCases[testCases.length - 1] : null

  return (
    <div>
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
        <Badge color={problem.is_published ? 'green' : 'yellow'}>{problem.is_published ? 'Published' : 'Draft'}</Badge>
        {problem.allowed_languages?.map((l) => <Badge key={l} color="blue">{l}</Badge>)}
      </div>
      <p style={{ marginBottom: '1.5rem', whiteSpace: 'pre-wrap' }}>{problem.description}</p>
      {problem.constraints && <p style={{ color: 'var(--color-text-muted)', marginBottom: '1.5rem' }}><strong>Constraints:</strong> {problem.constraints}</p>}

      <h2 style={{ fontSize: '1.125rem', fontWeight: 600, marginBottom: '1rem' }}>Test Cases</h2>
      {latestVersion && (
        <p style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)', marginBottom: '0.5rem' }}>Current version: {latestVersion.version_number} ({latestVersion.test_cases?.length ?? 0} cases)</p>
      )}
      <TestCaseEditor onSave={handleSaveVersion} saving={saving} />
    </div>
  )
}

function StudentView({ problem, id }) {
  const [language, setLanguage] = useState(problem.allowed_languages?.[0] ?? 'python')
  const [code, setCode] = useState('')
  const [pendingId, setPendingId] = useState(null)
  const [error, setError] = useState('')
  const { data: testCases } = useQuery({ queryKey: ['test-cases', id], queryFn: () => listTestCases(id) })

  // Poll submission status until done
  const { data: submission } = useQuery({
    queryKey: ['submission', pendingId],
    queryFn: () => getSubmission(pendingId),
    enabled: !!pendingId,
    refetchInterval: (data) => {
      if (!data) return 2000
      return data.status === 'pending' || data.status === 'running' ? 2000 : false
    },
  })

  async function handleSubmit() {
    setError('')
    try {
      const sub = await submitCode(id, language, code)
      setPendingId(sub.id)
    } catch (err) {
      setError(err.response?.data?.detail ?? 'Submission failed.')
    }
  }

  const publicIds = new Set((testCases ?? []).filter((tc) => tc.is_public).map((tc) => tc.id))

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
          {testCases.filter((tc) => tc.is_public).map((tc, i) => (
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
        <Button onClick={handleSubmit} disabled={!code.trim()}>Submit</Button>
        {pendingId && <a href={`/problems/${id}/submissions`} style={{ fontSize: '0.875rem' }}>View all submissions →</a>}
      </div>
      <ErrorMessage message={error} />

      {submission && (
        <div style={{ marginTop: '1.5rem' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.5rem' }}>
            Latest Result — <Badge color={submission.status === 'done' ? 'green' : submission.status === 'error' ? 'red' : 'yellow'}>{submission.status}</Badge>
          </h3>
          {(submission.status === 'pending' || submission.status === 'running') && (
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}><LoadingSpinner /><span>Evaluating…</span></div>
          )}
          {submission.status === 'done' && (
            <SubmissionResultTable results={submission.results} publicTestCaseIds={publicIds} />
          )}
        </div>
      )}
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
