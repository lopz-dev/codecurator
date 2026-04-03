import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createClass } from '@/services/classes'
import { getErrorMessage } from '@/utils/errors'
import Layout from '@/components/common/Layout'
import Input from '@/components/common/Input'
import Button from '@/components/common/Button'
import ErrorMessage from '@/components/common/ErrorMessage'

export default function NewClassPage() {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const cls = await createClass({ name, description, class_password: password })
      navigate(`/classes/${cls.id}`)
    } catch (err) {
      setError(err.response?.data?.detail ?? 'Failed to create class.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Layout>
      <h1 style={{ marginBottom: '1.5rem', fontSize: '1.5rem', fontWeight: 700 }}>Create New Class</h1>
      <div style={{ maxWidth: '480px' }}>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <Input label="Class Name" value={name} onChange={(e) => setName(e.target.value)} required />
          <div>
            <label style={{ fontSize: '0.875rem', fontWeight: 500 }}>Description (optional)</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3}
              style={{ width: '100%', padding: '0.5rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', fontSize: '1rem', marginTop: '0.25rem' }} />
          </div>
          <Input label="Class Password (students use this to enroll)" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <ErrorMessage message={error} />
          <Button type="submit" disabled={loading}>{loading ? 'Creating…' : 'Create Class'}</Button>
        </form>
      </div>
    </Layout>
  )
}
