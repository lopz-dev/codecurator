import api from './api'

export async function getLeaderboard(classId) {
  const res = await api.get(`/classes/${classId}/leaderboard`)
  return res.data
}

export async function getProblemLeaderboard(problemId) {
  const res = await api.get(`/problems/${problemId}/leaderboard`)
  return res.data
}
