import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  adminGetStats,
  adminListUsers, adminCreateUser, adminDeactivateUser, adminChangeRole,
  adminGetConfig, adminSetConfig,
  adminListClasses, adminDeleteClass,
} from '@/services/admin'
import { getErrorMessage } from '@/utils/errors'
import Layout from '@/components/common/Layout'
import Button from '@/components/common/Button'
import Badge from '@/components/common/Badge'
import LoadingSpinner from '@/components/common/LoadingSpinner'
import ErrorMessage from '@/components/common/ErrorMessage'

const ROLES = ['student', 'teacher', 'superadmin']

// ── Dashboard ────────────────────────────────────────────────────────────────

function DashboardTab() {
  const { data: s, isPending, isError } = useQuery({ queryKey: ['admin-stats'], queryFn: adminGetStats })

  if (isPending) return <LoadingSpinner />
  if (isError) return <ErrorMessage message="Failed to load stats." />

  const subsByStatus = s.submissions.by_status ?? {}
  const done = subsByStatus.done ?? 0
  const error = subsByStatus.error ?? 0
  const pending = (subsByStatus.pending ?? 0) + (subsByStatus.running ?? 0)
  const passRate = s.submissions.total > 0 ? Math.round((done / s.submissions.total) * 100) : 0

  return (
    <div>
      {/* Top-level counts */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        <StatCard label="Total Users" value={s.users.total} sub={`${s.users.active} active`} color="var(--color-primary)" />
        <StatCard label="Teachers" value={s.users.by_role?.teacher ?? 0} color="#7c3aed" />
        <StatCard label="Students" value={s.users.by_role?.student ?? 0} color="#0891b2" />
        <StatCard label="Classes" value={s.classes.total} sub={`${s.classes.archived} archived`} color="#d97706" />
        <StatCard label="Problems" value={s.problems.total} sub={`${s.problems.published} published`} color="#059669" />
        <StatCard label="Submissions" value={s.submissions.total} sub={`${passRate}% completed`} color="#dc2626" />
        <StatCard label="Enrollments" value={s.enrollments} color="#6b7280" />
      </div>

      {/* Breakdowns */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
        <Section title="Users by Role">
          <BarGroup rows={[
            { label: 'Students', value: s.users.by_role?.student ?? 0, total: s.users.total, color: '#0891b2' },
            { label: 'Teachers', value: s.users.by_role?.teacher ?? 0, total: s.users.total, color: '#7c3aed' },
            { label: 'Superadmins', value: s.users.by_role?.superadmin ?? 0, total: s.users.total, color: '#dc2626' },
          ]} />
          <div style={{ marginTop: '0.75rem', display: 'flex', gap: '0.75rem', fontSize: '0.8125rem' }}>
            <span style={{ color: '#16a34a' }}>● {s.users.active} active</span>
            <span style={{ color: '#dc2626' }}>● {s.users.inactive} inactive</span>
          </div>
        </Section>

        <Section title="Submissions by Status">
          <BarGroup rows={[
            { label: 'Completed', value: done, total: s.submissions.total, color: '#16a34a' },
            { label: 'Error', value: error, total: s.submissions.total, color: '#dc2626' },
            { label: 'Pending / Running', value: pending, total: s.submissions.total, color: '#d97706' },
          ]} />
        </Section>

        <Section title="Problems">
          <BarGroup rows={[
            { label: 'Published', value: s.problems.published, total: s.problems.total, color: '#059669' },
            { label: 'Draft', value: s.problems.total - s.problems.published, total: s.problems.total, color: '#9ca3af' },
          ]} />
        </Section>

        <Section title="Classes">
          <BarGroup rows={[
            { label: 'Active', value: s.classes.total - s.classes.archived, total: s.classes.total, color: '#059669' },
            { label: 'Archived', value: s.classes.archived, total: s.classes.total, color: '#9ca3af' },
          ]} />
          <p style={{ marginTop: '0.75rem', fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
            Avg {s.classes.total > 0 ? (s.enrollments / s.classes.total).toFixed(1) : 0} students per class
          </p>
        </Section>
      </div>
    </div>
  )
}

function StatCard({ label, value, sub, color }) {
  return (
    <div style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', padding: '1rem 1.25rem' }}>
      <div style={{ fontSize: '2rem', fontWeight: 700, lineHeight: 1, color }}>{value}</div>
      <div style={{ fontSize: '0.8125rem', fontWeight: 600, marginTop: '0.25rem' }}>{label}</div>
      {sub && <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '0.125rem' }}>{sub}</div>}
    </div>
  )
}

function Section({ title, children }) {
  return (
    <div style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', padding: '1rem 1.25rem' }}>
      <h3 style={{ fontSize: '0.9375rem', fontWeight: 600, marginBottom: '0.75rem' }}>{title}</h3>
      {children}
    </div>
  )
}

function BarGroup({ rows }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      {rows.map(({ label, value, total, color }) => {
        const pct = total > 0 ? Math.round((value / total) * 100) : 0
        return (
          <div key={label}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8125rem', marginBottom: '0.2rem' }}>
              <span>{label}</span>
              <span style={{ color: 'var(--color-text-muted)' }}>{value} <span style={{ fontSize: '0.75rem' }}>({pct}%)</span></span>
            </div>
            <div style={{ height: '6px', background: '#f3f4f6', borderRadius: '9999px', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: '9999px', transition: 'width 0.3s' }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ── Users ────────────────────────────────────────────────────────────────────

function CreateUserForm({ onDone }) {
  const qc = useQueryClient()
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'teacher' })
  const [error, setError] = useState('')
  const create = useMutation({
    mutationFn: adminCreateUser,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] })
      qc.invalidateQueries({ queryKey: ['admin-stats'] })
      onDone()
    },
    onError: (e) => setError(getErrorMessage(e, 'Failed to create user.')),
  })

  function set(field) { return (e) => setForm((f) => ({ ...f, [field]: e.target.value })) }

  return (
    <div style={{ background: '#f9fafb', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', padding: '1rem', marginBottom: '1rem' }}>
      <h3 style={{ fontSize: '0.9375rem', fontWeight: 600, marginBottom: '0.75rem' }}>Create User</h3>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '0.5rem' }}>
        <input placeholder="Full name" value={form.name} onChange={set('name')} style={inputStyle} />
        <input placeholder="Email" type="email" value={form.email} onChange={set('email')} style={inputStyle} />
        <input placeholder="Password" type="password" value={form.password} onChange={set('password')} style={inputStyle} />
        <select value={form.role} onChange={set('role')} style={inputStyle}>
          {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>
      <ErrorMessage message={error} />
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <Button size="sm" onClick={() => create.mutate(form)} disabled={!form.name || !form.email || !form.password}>Create</Button>
        <Button variant="ghost" size="sm" onClick={onDone}>Cancel</Button>
      </div>
    </div>
  )
}

function UsersTab() {
  const qc = useQueryClient()
  const [showCreate, setShowCreate] = useState(false)
  const { data: users, isPending, isError } = useQuery({ queryKey: ['admin-users'], queryFn: adminListUsers })
  const deactivate = useMutation({
    mutationFn: adminDeactivateUser,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] })
      qc.invalidateQueries({ queryKey: ['admin-stats'] })
    },
  })
  const changeRole = useMutation({
    mutationFn: ({ id, role }) => adminChangeRole(id, role),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] })
      qc.invalidateQueries({ queryKey: ['admin-stats'] })
    },
  })

  if (isPending) return <LoadingSpinner />
  if (isError) return <ErrorMessage message="Failed to load users. Check that you have superadmin access." />

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.75rem' }}>
        <Button size="sm" onClick={() => setShowCreate((v) => !v)}>{showCreate ? 'Cancel' : '+ Create User'}</Button>
      </div>
      {showCreate && <CreateUserForm onDone={() => setShowCreate(false)} />}
      {!users?.length
        ? <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>No users found.</p>
        : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
            <thead><tr style={{ background: '#f9fafb' }}>
              <th style={th}>Name</th><th style={th}>Email</th><th style={th}>Role</th><th style={th}>Status</th><th style={th}>Actions</th>
            </tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                  <td style={td}>{u.name}</td>
                  <td style={td}>{u.email}</td>
                  <td style={td}>
                    <select
                      value={u.role}
                      onChange={(e) => changeRole.mutate({ id: u.id, role: e.target.value })}
                      style={{ padding: '0.2rem 0.4rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', fontSize: '0.8125rem' }}
                    >
                      {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </td>
                  <td style={td}><Badge color={u.is_active ? 'green' : 'red'}>{u.is_active ? 'Active' : 'Inactive'}</Badge></td>
                  <td style={td}>
                    {u.is_active && <Button variant="danger" size="sm" onClick={() => deactivate.mutate(u.id)}>Deactivate</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
    </>
  )
}

// ── Classes ──────────────────────────────────────────────────────────────────

function ClassesTab() {
  const qc = useQueryClient()
  const { data: classes, isPending, isError } = useQuery({ queryKey: ['admin-classes'], queryFn: adminListClasses })
  const del = useMutation({
    mutationFn: adminDeleteClass,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-classes'] })
      qc.invalidateQueries({ queryKey: ['admin-stats'] })
    },
  })

  if (isPending) return <LoadingSpinner />
  if (isError) return <ErrorMessage message="Failed to load classes." />
  if (!classes?.length) return <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>No classes yet. Teachers create classes from their dashboard.</p>

  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
      <thead><tr style={{ background: '#f9fafb' }}>
        <th style={th}>Name</th><th style={th}>Description</th><th style={th}>Archived</th><th style={th}>Actions</th>
      </tr></thead>
      <tbody>
        {classes.map((c) => (
          <tr key={c.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
            <td style={td}>{c.name}</td>
            <td style={{ ...td, color: 'var(--color-text-muted)' }}>{c.description ?? '—'}</td>
            <td style={td}><Badge color={c.is_archived ? 'red' : 'green'}>{c.is_archived ? 'Yes' : 'No'}</Badge></td>
            <td style={td}>
              <Button variant="danger" size="sm" onClick={() => { if (confirm(`Delete class "${c.name}"?`)) del.mutate(c.id) }}>Delete</Button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

// ── Config ───────────────────────────────────────────────────────────────────

function ConfigTab() {
  const qc = useQueryClient()
  const { data: config, isPending, isError } = useQuery({ queryKey: ['admin-config'], queryFn: adminGetConfig })
  const [editing, setEditing] = useState({})
  const [newEntry, setNewEntry] = useState({ key: '', value: '' })
  const [showAdd, setShowAdd] = useState(false)

  async function handleSave(key) {
    await adminSetConfig(key, editing[key])
    qc.invalidateQueries({ queryKey: ['admin-config'] })
    setEditing((prev) => { const n = { ...prev }; delete n[key]; return n })
  }

  async function handleAdd() {
    if (!newEntry.key) return
    await adminSetConfig(newEntry.key, newEntry.value)
    qc.invalidateQueries({ queryKey: ['admin-config'] })
    setNewEntry({ key: '', value: '' })
    setShowAdd(false)
  }

  if (isPending) return <LoadingSpinner />
  if (isError) return <ErrorMessage message="Failed to load platform config." />

  const entries = config ? Object.entries(config) : []

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.75rem' }}>
        <Button size="sm" onClick={() => setShowAdd((v) => !v)}>{showAdd ? 'Cancel' : '+ Add Config'}</Button>
      </div>
      {showAdd && (
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem', alignItems: 'center' }}>
          <input placeholder="key" value={newEntry.key} onChange={(e) => setNewEntry((n) => ({ ...n, key: e.target.value }))} style={{ ...inputStyle, fontFamily: 'monospace' }} />
          <input placeholder="value" value={newEntry.value} onChange={(e) => setNewEntry((n) => ({ ...n, value: e.target.value }))} style={{ ...inputStyle, fontFamily: 'monospace' }} />
          <Button size="sm" onClick={handleAdd} disabled={!newEntry.key}>Add</Button>
        </div>
      )}
      {!entries.length
        ? <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>No config entries yet. Use &quot;+ Add Config&quot; to add one.</p>
        : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
            <thead><tr style={{ background: '#f9fafb' }}><th style={th}>Key</th><th style={th}>Value</th><th style={th}>Actions</th></tr></thead>
            <tbody>
              {entries.map(([key, value]) => (
                <tr key={key} style={{ borderBottom: '1px solid var(--color-border)' }}>
                  <td style={{ ...td, fontFamily: 'monospace' }}>{key}</td>
                  <td style={td}>
                    {editing[key] !== undefined
                      ? <input value={editing[key]} onChange={(e) => setEditing({ ...editing, [key]: e.target.value })} style={{ ...inputStyle, fontFamily: 'monospace' }} />
                      : <code>{value}</code>}
                  </td>
                  <td style={td}>
                    {editing[key] !== undefined
                      ? <><Button size="sm" onClick={() => handleSave(key)}>Save</Button> <Button variant="ghost" size="sm" onClick={() => setEditing((p) => { const n = { ...p }; delete n[key]; return n })}>Cancel</Button></>
                      : <Button variant="outline" size="sm" onClick={() => setEditing({ ...editing, [key]: value })}>Edit</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
    </>
  )
}

// ── Page ─────────────────────────────────────────────────────────────────────

const TABS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'users', label: 'Users' },
  { id: 'classes', label: 'Classes' },
  { id: 'config', label: 'Platform Config' },
]

export default function AdminPage() {
  const [tab, setTab] = useState('dashboard')

  return (
    <Layout>
      <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '1.5rem' }}>Admin Panel</h1>
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', borderBottom: '1px solid var(--color-border)', paddingBottom: '0.5rem' }}>
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            style={{ padding: '0.375rem 0.75rem', border: 'none', borderRadius: 'var(--radius)', cursor: 'pointer', fontWeight: tab === t.id ? 700 : 400, background: tab === t.id ? 'var(--color-primary)' : 'transparent', color: tab === t.id ? '#fff' : 'var(--color-text)' }}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'dashboard' && <DashboardTab />}
      {tab === 'users' && <UsersTab />}
      {tab === 'classes' && <ClassesTab />}
      {tab === 'config' && <ConfigTab />}
    </Layout>
  )
}

const th = { padding: '0.5rem 0.75rem', textAlign: 'left', fontWeight: 600, borderBottom: '2px solid var(--color-border)' }
const td = { padding: '0.5rem 0.75rem' }
const inputStyle = { padding: '0.3rem 0.5rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', fontSize: '0.875rem', width: '100%' }
