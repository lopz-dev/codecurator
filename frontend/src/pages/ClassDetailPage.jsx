import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getClass, getClassStats, getSubmissionCounts, listStudents, removeStudent } from '@/services/classes'
import { listProblems } from '@/services/problems'
import { useAuthStore } from '@/store/authStore'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import Layout from '@/components/common/Layout'
import ProblemCard from '@/components/features/ProblemCard'
import Button from '@/components/common/Button'
import LoadingSpinner from '@/components/common/LoadingSpinner'

export default function ClassDetailPage() {
  const { id } = useParams()
  const user = useAuthStore((s) => s.user)
  const isTeacher = user?.role === 'teacher'

  const qc = useQueryClient()
  const { data: cls } = useQuery({ queryKey: ['class', id], queryFn: () => getClass(id) })
  const { data: problems, isLoading } = useQuery({ queryKey: ['problems', id], queryFn: () => listProblems(id) })
  const { data: stats } = useQuery({
    queryKey: ['class-stats', id],
    queryFn: () => getClassStats(id),
    enabled: isTeacher,
  })
  const { data: students } = useQuery({
    queryKey: ['students', id],
    queryFn: () => listStudents(id),
    enabled: isTeacher,
  })
  const { data: submissionCounts } = useQuery({
    queryKey: ['submission-counts', id],
    queryFn: () => getSubmissionCounts(id),
    enabled: !isTeacher,
  })
  const remove = useMutation({
    mutationFn: (studentId) => removeStudent(id, studentId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['students', id] })
      qc.invalidateQueries({ queryKey: ['class-stats', id] })
    },
  })

  // Build a lookup: problem_id → { students_submitted, students_passed }
  const statsById = {}
  if (stats) {
    for (const ps of stats.problem_stats) {
      statsById[ps.problem_id] = ps
    }
  }

  return (
    <Layout>
      {cls && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
            <div>
              <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>{cls.name}</h1>
              {cls.description && <p style={{ color: 'var(--color-text-muted)' }}>{cls.description}</p>}
              {isTeacher && (
                <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '0.5rem' }}>
                  Class ID: <code>{cls.id}</code> | Password: <code>{cls.class_password}</code>
                </p>
              )}
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <Link to={`/classes/${id}/leaderboard`}><Button variant="outline" size="sm">Leaderboard</Button></Link>
              {isTeacher && (
                <Link to={`/classes/${id}/problems/new`}><Button size="sm">+ New Problem</Button></Link>
              )}
            </div>
          </div>

          {/* Teacher dashboard */}
          {isTeacher && stats && (
            <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
              <StatCard label="Total Students" value={stats.total_students} />
              <StatCard label="Problems" value={problems?.length ?? '—'} />
              <StatCard
                label="Fully Solved"
                value={stats.problem_stats.filter((ps) => ps.students_passed > 0).length}
                note="problems with ≥1 student passed"
              />
            </div>
          )}

          <h2 style={{ fontSize: '1.125rem', fontWeight: 600, marginBottom: '1rem' }}>
            Problems {problems ? `(${problems.length})` : ''}
          </h2>
          {isLoading && <LoadingSpinner />}
          {problems?.length === 0 && <p style={{ color: 'var(--color-text-muted)' }}>No problems yet.</p>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {problems?.map((p) => (
              <ProblemCard
                key={p.id}
                problem={p}
                stats={isTeacher ? statsById[p.id] : undefined}
                totalStudents={isTeacher ? stats?.total_students : undefined}
                submittedCount={!isTeacher ? submissionCounts?.[p.id] : undefined}
              />
            ))}
          </div>

          {isTeacher && (
            <div style={{ marginTop: '2.5rem' }}>
              <h2 style={{ fontSize: '1.125rem', fontWeight: 600, marginBottom: '1rem' }}>
                Students {students ? `(${students.length})` : ''}
              </h2>
              {!students && <LoadingSpinner />}
              {students?.length === 0 && (
                <p style={{ color: 'var(--color-text-muted)' }}>No students enrolled yet.</p>
              )}
              {students?.length > 0 && (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
                  <thead>
                    <tr style={{ background: '#f9fafb' }}>
                      <th style={th}>#</th>
                      <th style={th}>Name</th>
                      <th style={th}>Email</th>
                      <th style={th}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((s, i) => (
                      <tr key={s.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                        <td style={{ ...td, color: 'var(--color-text-muted)', width: '2.5rem' }}>{i + 1}</td>
                        <td style={td}>{s.name}</td>
                        <td style={{ ...td, color: 'var(--color-text-muted)' }}>{s.email}</td>
                        <td style={{ ...td, textAlign: 'right' }}>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => { if (confirm(`Remove ${s.name} from this class?`)) remove.mutate(s.id) }}
                          >
                            Remove
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </>
      )}
    </Layout>
  )
}

const th = { padding: '0.5rem 0.75rem', textAlign: 'left', fontWeight: 600, borderBottom: '2px solid var(--color-border)' }
const td = { padding: '0.5rem 0.75rem' }

function StatCard({ label, value, note }) {
  return (
    <div style={{
      background: 'var(--color-surface)',
      border: '1px solid var(--color-border)',
      borderRadius: 'var(--radius)',
      padding: '0.875rem 1.25rem',
      minWidth: '140px',
    }}>
      <div style={{ fontSize: '1.75rem', fontWeight: 700, lineHeight: 1 }}>{value}</div>
      <div style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', marginTop: '0.25rem' }}>{label}</div>
      {note && <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '0.125rem' }}>{note}</div>}
    </div>
  )
}
