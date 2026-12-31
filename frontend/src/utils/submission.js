/**
 * Derives a display status from a submission.
 * "done" only means execution finished — pass/fail comes from results.
 */
export function displayStatus(sub) {
  if (sub.status === 'done') {
    const results = sub.results ?? []
    if (results.length === 0) return { label: 'done', color: 'yellow' }
    return results.every((r) => r.passed)
      ? { label: 'passed', color: 'green' }
      : { label: 'failed', color: 'red' }
  }
  if (sub.status === 'error') return { label: 'error', color: 'red' }
  return { label: sub.status, color: 'yellow' }
}

/** True once a submission has stopped running, whether it was graded or hit an error. */
export function isFinished(sub) {
  return sub?.status === 'done' || sub?.status === 'error'
}
