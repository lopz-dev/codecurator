import { Link } from 'react-router-dom'

export default function ClassCard({ class: cls }) {
  return (
    <Link
      to={`/classes/${cls.id}`}
      style={{ textDecoration: 'none' }}
    >
      <div
        style={{
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius)',
          padding: '1.25rem',
          boxShadow: 'var(--shadow)',
          transition: 'box-shadow 0.15s',
          cursor: 'pointer',
        }}
        onMouseOver={(e) => (e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.1)')}
        onMouseOut={(e) => (e.currentTarget.style.boxShadow = 'var(--shadow)')}
      >
        <h3 style={{ margin: '0 0 0.5rem', color: 'var(--color-text)', fontSize: '1.125rem' }}>
          {cls.name}
        </h3>
        {cls.description && (
          <p style={{ margin: 0, color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>
            {cls.description}
          </p>
        )}
      </div>
    </Link>
  )
}
