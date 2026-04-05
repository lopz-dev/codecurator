import api from './api'

export async function listProblems(classId) {
  const res = await api.get(`/classes/${classId}/problems`)
  return res.data
}

export async function getProblem(id) {
  const res = await api.get(`/problems/${id}`)
  return res.data
}

export async function createProblem(classId, data) {
  const res = await api.post(`/classes/${classId}/problems`, data)
  return res.data
}

export async function updateProblem(id, data) {
  const res = await api.patch(`/problems/${id}`, data)
  return res.data
}

export async function deleteProblem(id) {
  await api.delete(`/problems/${id}`)
}

export async function copyProblem(id, targetClassId, copyTestCases = false) {
  const res = await api.post(`/problems/${id}/copy`, {
    target_class_id: targetClassId,
    copy_test_cases: copyTestCases,
  })
  return res.data
}
