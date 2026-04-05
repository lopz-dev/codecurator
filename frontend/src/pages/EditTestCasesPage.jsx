import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { getProblem } from '@/services/problems'
import { listTestCases, createVersion } from '@/services/testCases'
import Layout from '@/components/common/Layout'
import TestCaseEditor from '@/components/features/TestCaseEditor'
import Button from '@/components/common/Button'
import LoadingSpinner from '@/components/common/LoadingSpinner'

export default function EditTestCasesPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const { data: problem } = useQuery({ queryKey: ['problem', id], queryFn: () => getProblem(id) })
  const { data: versions, isPending } = useQuery({ queryKey: ['test-cases', id], queryFn: () => listTestCases(id) })

  const latestVersion = Array.isArray(versions) && versions.length > 0 ? versions[versions.length - 1] : null

  async function handleSave(cases) {
    setSaving(true)
    try {
      await createVersion(id, cases)
      qc.invalidateQueries({ queryKey: ['test-cases', id] })
      setSaved(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Layout>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <div>
          <Link to={`/problems/${id}`} style={{ fontSize: '0.875rem', color: 'var(--color-primary)', textDecoration: 'none' }}>
            ← Back to Problem
          </Link>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>
            {problem?.title} — Edit Test Cases
          </h1>
        </div>
        {latestVersion && (
          <div style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', textAlign: 'right' }}>
            <div>Current: Version {latestVersion.version_number}</div>
            <div>{latestVersion.test_cases.length} test case{latestVersion.test_cases.length !== 1 ? 's' : ''}</div>
            <div>Saving creates a new version</div>
          </div>
        )}
      </div>

      {saved && (
        <div style={{ marginBottom: '1rem', padding: '0.75rem 1rem', background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 'var(--radius)', fontSize: '0.875rem', color: '#166534', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>New version saved successfully.</span>
          <Button size="sm" variant="outline" onClick={() => navigate(`/problems/${id}`)}>Back to Problem</Button>
        </div>
      )}

      {isPending
        ? <LoadingSpinner />
        : <TestCaseEditor onSave={handleSave} saving={saving} initialCases={latestVersion?.test_cases} />
      }
    </Layout>
  )
}
