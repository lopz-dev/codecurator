import api from './api'

export async function listNotifications(unreadOnly = false) {
  const res = await api.get('/notifications', { params: { unread_only: unreadOnly } })
  return res.data
}

export async function markRead(id) {
  const res = await api.patch(`/notifications/${id}/read`)
  return res.data
}

export async function markAllRead() {
  await api.patch('/notifications/read-all')
}
