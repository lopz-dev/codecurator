import { describe, it, expect } from 'vitest'
import { displayStatus } from './submission'

describe('displayStatus', () => {
  it('returns passed/green when all results passed', () => {
    const sub = { status: 'done', results: [{ passed: true }, { passed: true }] }
    expect(displayStatus(sub)).toEqual({ label: 'passed', color: 'green' })
  })

  it('returns failed/red when any result did not pass', () => {
    const sub = { status: 'done', results: [{ passed: true }, { passed: false }] }
    expect(displayStatus(sub)).toEqual({ label: 'failed', color: 'red' })
  })

  it('returns done/yellow when status is done but no results yet', () => {
    const sub = { status: 'done', results: [] }
    expect(displayStatus(sub)).toEqual({ label: 'done', color: 'yellow' })
  })

  it('returns done/yellow when results is undefined', () => {
    const sub = { status: 'done' }
    expect(displayStatus(sub)).toEqual({ label: 'done', color: 'yellow' })
  })

  it('returns error/red when status is error', () => {
    const sub = { status: 'error', results: [] }
    expect(displayStatus(sub)).toEqual({ label: 'error', color: 'red' })
  })

  it('returns the raw status/yellow for pending or running', () => {
    expect(displayStatus({ status: 'pending' })).toEqual({ label: 'pending', color: 'yellow' })
    expect(displayStatus({ status: 'running' })).toEqual({ label: 'running', color: 'yellow' })
  })
})
