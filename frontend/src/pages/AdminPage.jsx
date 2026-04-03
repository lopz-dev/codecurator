import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminListUsers, adminDeactivateUser, adminGetConfig, adminSetConfig, adminListClasses, adminDeleteClass } from '@/services/admin'
import Layout from '@/components/common/Layout'
import Button from '@/components/common/Button'
import Badge from '@/components/common/Badge'
import LoadingSpinner from '@/components/common/LoadingSpinner'

function UsersTab() {
  const qc = useQueryClient()
  const { data: users, isLoading } = useQuery({ queryKey: ['admin-users'], queryFn: adminListUsers })
  const deactivate = useMutation({ mutationFn: adminDeactivateUser, onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-users'] }) })

  if (isLoading) return <LoadingSpinner />
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
      <thead><tr style={{ background: '#f9fafb' }}><th style={th}>Name</th><th style={th}>Email</th><th style={th}>Role</th><th style={th}>Active</th><th style={th}>Actions</th></tr></thead>
      <tbody>
        {users?.map((u) => (
          <tr key={u.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
            <td style={td}>{u.name}</td>
            <td style={td}>{u.email}</td>
            <td style={td}><Badge color={u.role === 'superadmin' ? 'red' : u.role === 'teacher' ? 'blue' : 'gray'}>{u.role}</Badge></td>
            <td style={td}><Badge color={u.is_active ? 'green' : 'red'}>{u.is_active ? 'Active' : 'Inactive'}</Badge></td>
            <td style={td}>{u.is_active && <Button variant="danger" size="sm" onClick={() => deactivate.mutate(u.id)}>Deactivate</Button>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function ConfigTab() {
  const qc = useQueryClient()
  const { data: config, isLoading } = useQuery({ queryKey: ['admin-config'], queryFn: adminGetConfig })
  const [editing, setEditing] = useState({})

  async function handleSave(key) {
    await adminSetConfig(key, editing[key])
    qc.invalidateQueries({ queryKey: ['admin-config'] })
    setEditing((prev) => { const n = { ...prev }; delete n[key]; return n })
  }

  if (isLoading) return <LoadingSpinner />
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
      <thead><tr style={{ background: '#f9fafb' }}><th style={th}>Key</th><th style={th}>Value</th><th style={th}>Actions</th></tr></thead>
      <tbody>
        {config && Object.entries(config).map(([key, value]) => (
          <tr key={key} style={{ borderBottom: '1px solid var(--color-border)' }}>
            <td style={{ ...td, fontFamily: 'monospace' }}>{key}</td>
            <td style={td}>
              {editing[key] !== undefined
                ? <input value={editing[key]} onChange={(e) => setEditing({ ...editing, [key]: e.target.value })} style={{ padding: '0.25rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', fontFamily: 'monospace' }} />
                : <code>{value}</code>}
            </td>
            <td style={td}>
              {editing[key] !== undefined
                ? <><Button size="sm" onClick={() => handleSave(key)}>Save</Button> <Button variant="ghost" size="sm" onClick={() => setEditing((p) => { const n = {...p}; delete n[key]; return n })}>Cancel</Button></>
                : <Button variant="outline" size="sm" onClick={() => setEditing({ ...editing, [key]: value })}>Edit</Button>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function ClassesTab() {
  const qc = useQueryClient()
  const { data: classes, isLoading } = useQuery({ queryKey: ['admin-classes'], queryFn: adminListClasses })
  const del = useMutation({ mutationFn: adminDeleteClass, onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-classes'] }) })

  if (isLoading) return <LoadingSpinner />
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
      <thead><tr style={{ background: '#f9fafb' }}><th style={th}>Name</th><th style={th}>Archived</th><th style={th}>Actions</th></tr></thead>
      <tbody>
        {classes?.map((c) => (
          <tr key={c.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
            <td style={td}>{c.name}</td>
            <td style={td}><Badge color={c.is_archived ? 'red' : 'green'}>{c.is_archived ? 'Yes' : 'No'}</Badge></td>
            <td style={td}><Button variant="danger" size="sm" onClick={() => del.mutate(c.id)}>Delete</Button></td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

const TABS = [{ id: 'users', label: 'Users' }, { id: 'classes', label: 'Classes' }, { id: 'config', label: 'Platform Config' }]

export default function AdminPage() {
  const [tab, setTab] = useState('users')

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
      {tab === 'users' && <UsersTab />}
      {tab === 'classes' && <ClassesTab />}
      {tab === 'config' && <ConfigTab />}
    </Layout>
  )
}

const th = { padding: '0.5rem 0.75rem', textAlign: 'left', fontWeight: 600, borderBottom: '2px solid var(--color-border)' }
const td = { padding: '0.5rem 0.75rem' }
