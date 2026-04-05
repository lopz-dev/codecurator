import api from './api'

export async function listClasses() {
  const res = await api.get('/classes')
  return res.data
}

export async function getClass(id) {
  const res = await api.get(`/classes/${id}`)
  return res.data
}

export async function createClass(data) {
  const res = await api.post('/classes', data)
  return res.data
}

export async function updateClass(id, data) {
  const res = await api.patch(`/classes/${id}`, data)
  return res.data
}

export async function deleteClass(id) {
  await api.delete(`/classes/${id}`)
}

export async function enrollInClass(id, classPassword) {
  const res = await api.post(`/classes/${id}/enroll`, { class_password: classPassword })
  return res.data
}

export async function listStudents(classId) {
  const res = await api.get(`/classes/${classId}/students`)
  return res.data
}

export async function removeStudent(classId, studentId) {
  await api.delete(`/classes/${classId}/students/${studentId}`)
}

export async function updateLeaderboardSettings(classId, data) {
  const res = await api.patch(`/classes/${classId}/leaderboard-settings`, data)
  return res.data
}

export async function getClassStats(classId) {
  const res = await api.get(`/classes/${classId}/stats`)
  return res.data
}

export async function getSubmissionCounts(classId) {
  const res = await api.get(`/classes/${classId}/submission-counts`)
  return res.data
}
