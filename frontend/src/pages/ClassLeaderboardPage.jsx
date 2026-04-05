import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getLeaderboard } from '@/services/leaderboard'
import { getClass } from '@/services/classes'
import Layout from '@/components/common/Layout'
import LeaderboardTable from '@/components/features/LeaderboardTable'
import LoadingSpinner from '@/components/common/LoadingSpinner'
import ErrorMessage from '@/components/common/ErrorMessage'
import Button from '@/components/common/Button'

export default function ClassLeaderboardPage() {
  const { id } = useParams()
  const { data: cls } = useQuery({ queryKey: ['class', id], queryFn: () => getClass(id) })
  const { data: entries, isLoading, error } = useQuery({ queryKey: ['leaderboard', id], queryFn: () => getLeaderboard(id) })

  return (
    <Layout>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700 }}>{cls?.name} — Leaderboard</h1>
        <Link to={`/classes/${id}`}><Button variant="outline" size="sm">← Back to Class</Button></Link>
      </div>
      {isLoading && <LoadingSpinner />}
      {error && <ErrorMessage message="Leaderboard not available." />}
      {entries && <LeaderboardTable entries={entries} />}
    </Layout>
  )
}
