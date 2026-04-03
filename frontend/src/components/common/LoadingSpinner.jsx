export default function LoadingSpinner() {
  return (
    <div
      style={{
        width: '2rem',
        height: '2rem',
        border: '3px solid var(--color-border)',
        borderTop: '3px solid var(--color-primary)',
        borderRadius: '50%',
        animation: 'spin 0.8s linear infinite',
      }}
    />
  )
}
