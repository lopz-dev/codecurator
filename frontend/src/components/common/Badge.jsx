const colors = {
  green: { background: '#dcfce7', color: '#15803d' },
  red: { background: '#fee2e2', color: '#b91c1c' },
  yellow: { background: '#fef9c3', color: '#a16207' },
  blue: { background: '#dbeafe', color: '#1d4ed8' },
  gray: { background: '#f3f4f6', color: '#374151' },
}

export default function Badge({ children, color = 'gray' }) {
  return (
    <span
      style={{
        ...colors[color],
        padding: '0.125rem 0.5rem',
        borderRadius: '9999px',
        fontSize: '0.75rem',
        fontWeight: 600,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  )
}
