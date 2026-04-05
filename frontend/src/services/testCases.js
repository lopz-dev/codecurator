import api from './api'

export async function listTestCases(problemId) {
  const res = await api.get(`/problems/${problemId}/test-cases`)
  return res.data
}

export async function createVersion(problemId, testCases) {
  const res = await api.post(`/problems/${problemId}/test-case-versions`, {
    test_cases: testCases,
  })
  return res.data
}

export async function updateTestCase(id, data) {
  const res = await api.patch(`/test-cases/${id}`, data)
  return res.data
}

export async function deleteTestCase(id) {
  await api.delete(`/test-cases/${id}`)
}

export async function activateVersion(problemId, versionId) {
  const res = await api.post(`/problems/${problemId}/test-case-versions/${versionId}/activate`)
  return res.data
}
