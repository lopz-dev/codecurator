import api from './api'

export async function login(email, password) {
  const res = await api.post('/auth/login', { email, password })
  return res.data
}

export async function logout() {
  await api.post('/auth/logout')
}

export async function refresh() {
  const res = await api.post('/auth/refresh')
  return res.data
}

export async function getMe() {
  const res = await api.get('/users/me')
  return res.data
}

export async function updateMe(data) {
  const res = await api.patch('/users/me', data)
  return res.data
}
