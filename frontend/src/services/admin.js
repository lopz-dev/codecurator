import api from './api'

// Dashboard
export async function adminGetStats() {
  const res = await api.get('/admin/stats')
  return res.data
}

// Users
export async function adminListUsers() {
  const res = await api.get('/admin/users')
  return res.data
}

export async function adminCreateUser(data) {
  const res = await api.post('/admin/users', data)
  return res.data
}

export async function adminGetUser(id) {
  const res = await api.get(`/admin/users/${id}`)
  return res.data
}

export async function adminUpdateUser(id, data) {
  const res = await api.patch(`/admin/users/${id}`, data)
  return res.data
}

export async function adminDeactivateUser(id) {
  const res = await api.patch(`/admin/users/${id}/deactivate`)
  return res.data
}

export async function adminChangeRole(id, role) {
  const res = await api.patch(`/admin/users/${id}/role`, null, { params: { role } })
  return res.data
}

// Classes
export async function adminListClasses() {
  const res = await api.get('/admin/classes')
  return res.data
}

export async function adminDeleteClass(id) {
  await api.delete(`/admin/classes/${id}`)
}

// Problems
export async function adminListProblems() {
  const res = await api.get('/admin/problems')
  return res.data
}

// Config
export async function adminGetConfig() {
  const res = await api.get('/admin/config')
  return res.data
}

export async function adminSetConfig(key, value) {
  const res = await api.put(`/admin/config/${key}`, null, { params: { value } })
  return res.data
}
