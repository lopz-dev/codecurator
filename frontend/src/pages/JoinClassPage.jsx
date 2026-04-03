import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { enrollInClass } from '@/services/classes'
import { getErrorMessage } from '@/utils/errors'
import Layout from '@/components/common/Layout'
import Input from '@/components/common/Input'
import Button from '@/components/common/Button'
import ErrorMessage from '@/components/common/ErrorMessage'

export default function JoinClassPage() {
  const [classId, setClassId] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await enrollInClass(classId.trim(), password)
      navigate(`/classes/${classId.trim()}`)
    } catch (err) {
      setError(err.response?.data?.detail ?? 'Failed to join class.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Layout>
      <h1 style={{ marginBottom: '1.5rem', fontSize: '1.5rem', fontWeight: 700 }}>Join a Class</h1>
      <div style={{ maxWidth: '400px' }}>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <Input label="Class ID" value={classId} onChange={(e) => setClassId(e.target.value)} required placeholder="Paste the class UUID" />
          <Input label="Class Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <ErrorMessage message={error} />
          <Button type="submit" disabled={loading}>{loading ? 'Joining…' : 'Join Class'}</Button>
        </form>
      </div>
    </Layout>
  )
}
