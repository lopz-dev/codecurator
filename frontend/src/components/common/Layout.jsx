import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { logout } from '@/services/auth'
import NotificationBell from '@/components/features/NotificationBell'

export default function Layout({ children }) {
  const user = useAuthStore((s) => s.user)
  const clearUser = useAuthStore((s) => s.clearUser)
  const navigate = useNavigate()

  async function handleLogout() {
    try { await logout() } catch (_err) { /* ignore */ }
    clearUser()
    navigate('/login')
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header
        style={{
          background: 'var(--color-surface)',
          borderBottom: '1px solid var(--color-border)',
          padding: '0 1.5rem',
          height: '56px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          position: 'sticky',
          top: 0,
          zIndex: 100,
        }}
      >
        <Link to="/dashboard" style={{ fontWeight: 700, fontSize: '1.125rem', color: 'var(--color-primary)', textDecoration: 'none' }}>
          CodeCurator
        </Link>

        <nav style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          {user?.role === 'superadmin' && (
            <Link to="/admin" style={{ fontSize: '0.875rem' }}>Admin</Link>
          )}
          {user?.role === 'student' && (
            <Link to="/join" style={{ fontSize: '0.875rem' }}>Join Class</Link>
          )}
          <NotificationBell />
          <span style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)' }}>
            {user?.name}
          </span>
          <button
            onClick={handleLogout}
            style={{
              background: 'none',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius)',
              padding: '0.25rem 0.75rem',
              cursor: 'pointer',
              fontSize: '0.875rem',
            }}
          >
            Logout
          </button>
        </nav>
      </header>

      <main style={{ flex: 1, padding: '2rem 1.5rem', maxWidth: '1100px', width: '100%', margin: '0 auto' }}>
        {children}
      </main>
    </div>
  )
}
