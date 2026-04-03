export default function ErrorMessage({ message }) {
  if (!message) return null
  return (
    <div
      style={{
        padding: '0.75rem 1rem',
        background: '#fef2f2',
        border: '1px solid #fecaca',
        borderRadius: 'var(--radius)',
        color: 'var(--color-danger)',
        fontSize: '0.875rem',
      }}
    >
      {message}
    </div>
  )
}
