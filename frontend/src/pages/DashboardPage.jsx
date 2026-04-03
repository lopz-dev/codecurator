import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { listClasses } from '@/services/classes'
import { useAuthStore } from '@/store/authStore'
import Layout from '@/components/common/Layout'
import ClassCard from '@/components/features/ClassCard'
import Button from '@/components/common/Button'
import LoadingSpinner from '@/components/common/LoadingSpinner'
import ErrorMessage from '@/components/common/ErrorMessage'

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user)
  const { data: classes, isLoading, error } = useQuery({ queryKey: ['classes'], queryFn: listClasses })

  return (
    <Layout>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700 }}>My Classes</h1>
        {user?.role === 'teacher' && (
          <Link to="/classes/new"><Button>+ New Class</Button></Link>
        )}
        {user?.role === 'student' && (
          <Link to="/join"><Button>Join a Class</Button></Link>
        )}
      </div>
      {isLoading && <LoadingSpinner />}
      {error && <ErrorMessage message="Failed to load classes." />}
      {classes?.length === 0 && <p style={{ color: 'var(--color-text-muted)' }}>No classes yet.</p>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
        {classes?.map((cls) => <ClassCard key={cls.id} class={cls} />)}
      </div>
    </Layout>
  )
}
