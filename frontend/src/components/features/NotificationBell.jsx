import { useState } from 'react'
import { useNotifications, useMarkAllRead } from '@/hooks/useNotifications'
import { markRead } from '@/services/notifications'
import { useQueryClient } from '@tanstack/react-query'

export default function NotificationBell() {
  const [open, setOpen] = useState(false)
  const { data: notifications = [] } = useNotifications()
  const markAllRead = useMarkAllRead()
  const qc = useQueryClient()

  const unread = notifications.filter((n) => !n.is_read)

  async function handleMarkRead(id) {
    await markRead(id)
    qc.invalidateQueries({ queryKey: ['notifications'] })
  }

  return (
    <div style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen((v) => !v)}
        style={{
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          fontSize: '1.25rem',
          position: 'relative',
          padding: '0.25rem',
        }}
        aria-label="Notifications"
      >
        🔔
        {unread.length > 0 && (
          <span
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              background: 'var(--color-danger)',
              color: '#fff',
              borderRadius: '9999px',
              fontSize: '0.625rem',
              padding: '0 0.25rem',
              minWidth: '1rem',
              textAlign: 'center',
            }}
          >
            {unread.length}
          </span>
        )}
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            right: 0,
            top: '2rem',
            width: '320px',
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius)',
            boxShadow: 'var(--shadow)',
            zIndex: 500,
            maxHeight: '400px',
            overflowY: 'auto',
          }}
        >
          <div
            style={{
              padding: '0.75rem 1rem',
              borderBottom: '1px solid var(--color-border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <strong>Notifications</strong>
            {unread.length > 0 && (
              <button
                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.75rem', color: 'var(--color-primary)' }}
                onClick={() => markAllRead.mutate()}
              >
                Mark all read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p style={{ padding: '1rem', color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>
              No notifications
            </p>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                style={{
                  padding: '0.75rem 1rem',
                  borderBottom: '1px solid var(--color-border)',
                  background: n.is_read ? 'transparent' : '#eff6ff',
                  cursor: n.is_read ? 'default' : 'pointer',
                }}
                onClick={() => !n.is_read && handleMarkRead(n.id)}
              >
                <p style={{ fontSize: '0.875rem', margin: 0 }}>{n.message}</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', margin: '0.25rem 0 0' }}>
                  {new Date(n.created_at).toLocaleString()}
                </p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
