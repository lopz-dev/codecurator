import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getClass } from '@/services/classes'
import { listProblems } from '@/services/problems'
import { useAuthStore } from '@/store/authStore'
import Layout from '@/components/common/Layout'
import ProblemCard from '@/components/features/ProblemCard'
import Button from '@/components/common/Button'
import LoadingSpinner from '@/components/common/LoadingSpinner'

export default function ClassDetailPage() {
  const { id } = useParams()
  const user = useAuthStore((s) => s.user)
  const { data: cls } = useQuery({ queryKey: ['class', id], queryFn: () => getClass(id) })
  const { data: problems, isLoading } = useQuery({ queryKey: ['problems', id], queryFn: () => listProblems(id) })

  return (
    <Layout>
      {cls && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
            <div>
              <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>{cls.name}</h1>
              {cls.description && <p style={{ color: 'var(--color-text-muted)' }}>{cls.description}</p>}
              {user?.role === 'teacher' && (
                <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '0.5rem' }}>
                  Class ID: <code>{cls.id}</code> | Password: <code>{cls.class_password}</code>
                </p>
              )}
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <Link to={`/classes/${id}/leaderboard`}><Button variant="outline" size="sm">Leaderboard</Button></Link>
              {user?.role === 'teacher' && (
                <Link to={`/classes/${id}/problems/new`}><Button size="sm">+ New Problem</Button></Link>
              )}
            </div>
          </div>

          <h2 style={{ fontSize: '1.125rem', fontWeight: 600, marginBottom: '1rem' }}>Problems</h2>
          {isLoading && <LoadingSpinner />}
          {problems?.length === 0 && <p style={{ color: 'var(--color-text-muted)' }}>No problems yet.</p>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {problems?.map((p) => <ProblemCard key={p.id} problem={p} />)}
          </div>
        </>
      )}
    </Layout>
  )
}
