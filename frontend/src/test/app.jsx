import { render } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import api from '@/services/api'

/**
 * Replaces the network under axios, so tests use the real services and interceptors.
 * `routes` maps 'METHOD /url' to { status, data } or a function returning one.
 * Unlisted requests return an empty list. Returns the array of requests made so far.
 */
export function fakeApi(routes) {
  const calls = []
  api.defaults.adapter = async (config) => {
    const key = `${config.method.toUpperCase()} ${config.url}`
    calls.push(key)
    const route = routes[key]
    const reply = (typeof route === 'function' ? route() : route) ?? { status: 200, data: [] }
    const response = { ...reply, headers: {}, config, statusText: '' }
    if (reply.status >= 400) {
      throw Object.assign(new Error(`HTTP ${reply.status}`), { response, config })
    }
    return response
  }
  return calls
}

/** The body FastAPI sends when a request fails validation. */
export function validationError(field, msg) {
  return { status: 422, data: { detail: [{ type: 'x', loc: ['body', field], msg, input: '' }] } }
}

export function renderPage(element, { path = '/', at = path } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[at]}>
        <Routes>
          <Route path={path} element={element} />
          <Route path="*" element={<div>another page</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  )
}
