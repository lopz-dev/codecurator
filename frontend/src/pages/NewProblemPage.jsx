import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { createProblem } from '@/services/problems'
import { getErrorMessage } from '@/utils/errors'
import Layout from '@/components/common/Layout'
import Input from '@/components/common/Input'
import Button from '@/components/common/Button'
import ErrorMessage from '@/components/common/ErrorMessage'

const LANGUAGES = ['python', 'c', 'cpp', 'java']

export default function NewProblemPage() {
  const { id: classId } = useParams()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    title: '', description: '', constraints: '', deadline: '',
    timeout_ms: 10000, memory_limit_mb: 2048,
    allowed_languages: ['python'], submission_limit: '',
    leaderboard_visible_before_deadline: true, is_published: false,
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function set(field) { return (e) => setForm({ ...form, [field]: e.target.value }) }

  function toggleLang(lang) {
    const langs = form.allowed_languages.includes(lang)
      ? form.allowed_languages.filter((l) => l !== lang)
      : [...form.allowed_languages, lang]
    setForm({ ...form, allowed_languages: langs })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const payload = {
        ...form,
        submission_limit: form.submission_limit ? parseInt(form.submission_limit) : null,
        deadline: form.deadline || null,
      }
      const problem = await createProblem(classId, payload)
      navigate(`/problems/${problem.id}`)
    } catch (err) {
      setError(err.response?.data?.detail ?? 'Failed to create problem.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Layout>
      <h1 style={{ marginBottom: '1.5rem', fontSize: '1.5rem', fontWeight: 700 }}>New Problem</h1>
      <div style={{ maxWidth: '600px' }}>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <Input label="Title" value={form.title} onChange={set('title')} required />
          <div>
            <label style={{ fontSize: '0.875rem', fontWeight: 500 }}>Description *</label>
            <textarea value={form.description} onChange={set('description')} rows={6} required
              style={{ width: '100%', padding: '0.5rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', fontSize: '1rem', marginTop: '0.25rem', resize: 'vertical' }} />
          </div>
          <div>
            <label style={{ fontSize: '0.875rem', fontWeight: 500 }}>Constraints</label>
            <textarea value={form.constraints} onChange={set('constraints')} rows={3}
              style={{ width: '100%', padding: '0.5rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', fontSize: '1rem', marginTop: '0.25rem', resize: 'vertical' }} />
          </div>
          <Input label="Deadline" type="datetime-local" value={form.deadline} onChange={set('deadline')} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <Input label="Timeout (ms)" type="number" value={form.timeout_ms} onChange={set('timeout_ms')} min={100} />
            <Input label="Memory Limit (MB)" type="number" value={form.memory_limit_mb} onChange={set('memory_limit_mb')} min={64} />
          </div>
          <div>
            <label style={{ fontSize: '0.875rem', fontWeight: 500, display: 'block', marginBottom: '0.25rem' }}>Allowed Languages</label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {LANGUAGES.map((lang) => (
                <label key={lang} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.875rem' }}>
                  <input type="checkbox" checked={form.allowed_languages.includes(lang)} onChange={() => toggleLang(lang)} /> {lang}
                </label>
              ))}
            </div>
          </div>
          <Input label="Submission Limit (optional)" type="number" value={form.submission_limit} onChange={set('submission_limit')} min={1} placeholder="Unlimited" />
          <div style={{ display: 'flex', gap: '1rem' }}>
            <label style={{ fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} /> Publish immediately
            </label>
            <label style={{ fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <input type="checkbox" checked={form.leaderboard_visible_before_deadline} onChange={(e) => setForm({ ...form, leaderboard_visible_before_deadline: e.target.checked })} /> Leaderboard visible before deadline
            </label>
          </div>
          <ErrorMessage message={error} />
          <Button type="submit" disabled={loading}>{loading ? 'Creating…' : 'Create Problem'}</Button>
        </form>
      </div>
    </Layout>
  )
}
