import { describe, it, expect } from 'vitest'
import { screen, fireEvent } from '@testing-library/react'
import { useAuthStore } from '@/store/authStore'
import { fakeApi, renderPage, validationError } from '@/test/app'
import JoinClassPage from './JoinClassPage'
import NewClassPage from './NewClassPage'
import NewProblemPage from './NewProblemPage'
import AdminPage from './AdminPage'
import LoginPage from './LoginPage'

const as = (role) => useAuthStore.setState({ user: { id: 'u', name: role, role } })

function fill(inputs, value = 'a@b.co') {
  inputs.forEach((input) => fireEvent.change(input, { target: { value } }))
}

// A rejected form must show the reason. Rendering the raw error list blanks the whole page.
describe('forms rejected by validation', () => {
  it('join class', async () => {
    as('student')
    fakeApi({ 'POST /classes/CS101/enroll': validationError('class_id', 'Not a valid UUID') })
    const { container } = renderPage(<JoinClassPage />)
    fill(container.querySelectorAll('input'), 'CS101')
    fireEvent.click(screen.getByRole('button', { name: 'Join Class' }))
    expect(await screen.findByText('Not a valid UUID')).toBeInTheDocument()
  })

  it('new class', async () => {
    as('teacher')
    fakeApi({ 'POST /classes': validationError('name', 'Name is too long') })
    const { container } = renderPage(<NewClassPage />)
    fill(container.querySelectorAll('input'))
    fireEvent.submit(container.querySelector('form'))
    expect(await screen.findByText('Name is too long')).toBeInTheDocument()
  })

  it('new problem', async () => {
    as('teacher')
    fakeApi({ 'POST /classes/c/problems': validationError('timeout_ms', 'Not a valid integer') })
    const { container } = renderPage(<NewProblemPage />, {
      path: '/classes/:id/problems/new', at: '/classes/c/problems/new',
    })
    fireEvent.submit(container.querySelector('form'))
    expect(await screen.findByText('Not a valid integer')).toBeInTheDocument()
  })

  it('admin create user', async () => {
    as('superadmin')
    fakeApi({
      'GET /admin/stats': { status: 500, data: {} },
      'POST /admin/users': validationError('email', 'Not a valid email address'),
    })
    renderPage(<AdminPage />)
    fireEvent.click(screen.getByText('Users'))
    fireEvent.click(await screen.findByText('+ Create User'))
    fill(['Full name', 'Email', 'Password'].map((p) => screen.getByPlaceholderText(p)))
    fireEvent.click(screen.getByText('Create'))
    expect(await screen.findByText('Not a valid email address')).toBeInTheDocument()
  })

  it('login', async () => {
    fakeApi({ 'POST /auth/login': validationError('email', 'Not a valid email address') })
    const { container } = renderPage(<LoginPage />)
    fill(container.querySelectorAll('input'))
    fireEvent.submit(container.querySelector('form'))
    expect(await screen.findByText('Not a valid email address')).toBeInTheDocument()
  })
})
