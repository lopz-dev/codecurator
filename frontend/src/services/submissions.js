import api from './api'

export async function submitCode(problemId, language, code) {
  const res = await api.post(`/problems/${problemId}/submissions`, { language, code })
  return res.data
}

export async function listSubmissions(problemId) {
  const res = await api.get(`/problems/${problemId}/submissions`)
  return res.data
}

export async function getSubmission(id) {
  const res = await api.get(`/submissions/${id}`)
  return res.data
}
