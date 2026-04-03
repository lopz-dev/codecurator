import api from './api'

export async function getLeaderboard(classId) {
  const res = await api.get(`/classes/${classId}/leaderboard`)
  return res.data
}
