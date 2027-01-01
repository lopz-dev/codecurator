import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import api from './api'
import { login } from './auth'
import { useAuthStore } from '@/store/authStore'
import { fakeApi } from '@/test/app'

const unauthorized = (detail) => ({ status: 401, data: { detail } })

describe('api 401 handling', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: { id: 'u', role: 'student' } })
    vi.stubGlobal('location', { href: '/' })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('reports a wrong password without trying to refresh', async () => {
    const calls = fakeApi({ 'POST /auth/login': unauthorized('Invalid credentials') })

    await expect(login('a@example.com', 'wrong')).rejects.toMatchObject({
      response: { data: { detail: 'Invalid credentials' } },
    })
    expect(calls).toEqual(['POST /auth/login'])
  })

  it('logs out when the session cannot be refreshed', async () => {
    fakeApi({
      'GET /classes': unauthorized('expired'),
      'GET /notifications': unauthorized('expired'),
      'POST /auth/refresh': unauthorized('expired'),
    })

    const results = await Promise.allSettled([api.get('/classes'), api.get('/notifications')])

    expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected'])
    expect(useAuthStore.getState().user).toBeNull()
    expect(window.location.href).toBe('/login')
  })

  it('refreshes once and retries every waiting request', async () => {
    let fresh = false
    const guarded = () => (fresh ? { status: 200, data: 'ok' } : unauthorized('expired'))
    const calls = fakeApi({
      'GET /classes': guarded,
      'GET /notifications': guarded,
      'POST /auth/refresh': () => { fresh = true; return { status: 200, data: {} } },
    })

    const results = await Promise.all([api.get('/classes'), api.get('/notifications')])

    expect(results.map((r) => r.data)).toEqual(['ok', 'ok'])
    expect(calls.filter((c) => c === 'POST /auth/refresh')).toHaveLength(1)
  })
})
