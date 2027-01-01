import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { act, screen, fireEvent } from '@testing-library/react'
import { useAuthStore } from '@/store/authStore'
import { fakeApi, renderPage, validationError } from '@/test/app'
import ProblemPage from './ProblemPage'

const submission = (status) => ({
  id: 's1', problem_id: 'p', student_id: 'u', language: 'python', code: 'print(1)', status,
  is_best: status === 'done', submitted_at: '2026-01-01T00:00:00Z',
  results: status === 'done' ? [{ id: 'r', test_case_id: 't', passed: true, runtime_ms: 1 }] : [],
})
const ok = (data) => ({ status: 200, data })
const wait = (ms) => act(() => vi.advanceTimersByTimeAsync(ms))
const count = (calls, call) => calls.filter((c) => c === call).length

describe('submitting a solution', () => {
  let status, routes

  beforeEach(() => {
    vi.useFakeTimers()
    useAuthStore.setState({ user: { id: 'u', name: 'Ana', role: 'student' } })
    status = null
    routes = {
      'GET /problems/p': ok({ id: 'p', title: 'T', allowed_languages: ['python'] }),
      'GET /problems/p/submissions': () => ok(status ? [submission(status)] : []),
      'GET /submissions/s1': () => ok(submission(status)),
      'POST /problems/p/submissions': () => { status = 'pending'; return ok(submission(status)) },
    }
  })
  afterEach(() => vi.useRealTimers())

  async function openAndType() {
    const calls = fakeApi(routes)
    const { container } = renderPage(<ProblemPage />, { path: '/problems/:id', at: '/problems/p' })
    await wait(50)
    fireEvent.change(container.querySelector('textarea'), { target: { value: 'print(1)' } })
    return calls
  }

  it.each([['done', 'passed'], ['error', 'error']])(
    'polls until the submission is %s, then stops', async (finalStatus, label) => {
      const calls = await openAndType()
      fireEvent.click(screen.getByText('Submit'))
      await wait(50)
      await wait(4500)
      expect(screen.getByText('running')).toBeInTheDocument()

      status = finalStatus
      await wait(2500)
      await wait(50)
      expect(screen.queryByText('running')).not.toBeInTheDocument()
      expect(screen.getAllByText(label).length).toBeGreaterThan(0)

      const polls = count(calls, 'GET /submissions/s1')
      await wait(10_000)
      expect(count(calls, 'GET /submissions/s1')).toBe(polls)
    }
  )

  it('sends one submission when Submit is double-clicked', async () => {
    const calls = await openAndType()
    const button = screen.getByText('Submit')
    fireEvent.click(button)
    fireEvent.click(button)
    await wait(50)
    expect(count(calls, 'POST /problems/p/submissions')).toBe(1)
  })

  it('shows why a submission was rejected and allows another try', async () => {
    routes['POST /problems/p/submissions'] = validationError('code', 'Code is required')
    await openAndType()
    fireEvent.click(screen.getByText('Submit'))
    await wait(50)
    expect(screen.getByText('Code is required')).toBeInTheDocument()
    expect(screen.getByText('Submit')).toBeEnabled()
  })
})
