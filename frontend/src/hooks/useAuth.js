import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'

export function useAuth(requiredRole = null) {
  const user = useAuthStore((s) => s.user)
  const navigate = useNavigate()

  useEffect(() => {
    if (!user) {
      navigate('/login', { replace: true })
    } else if (requiredRole && user.role !== requiredRole) {
      navigate('/dashboard', { replace: true })
    }
  }, [user, requiredRole, navigate])

  return user
}
