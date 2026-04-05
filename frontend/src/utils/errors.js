/**
 * Extracts a human-readable string from an axios error response.
 * Handles FastAPI's 422 validation errors where detail is an array of
 * Pydantic error objects: { type, loc, msg, input, ctx }
 */
export function getErrorMessage(err, fallback = 'An unexpected error occurred.') {
  const detail = err?.response?.data?.detail
  if (!detail) return fallback
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    return detail.map((e) => e.msg ?? String(e)).join(', ')
  }
  return fallback
}
