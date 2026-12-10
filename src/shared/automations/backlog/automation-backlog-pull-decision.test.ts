import { describe, expect, it } from 'vitest'
import type { ProviderRateLimits } from '../../agent-usage/rate-limits/rate-limit-types'
import { decideAutomationBacklogPull } from './automation-backlog-pull-decision'
import { DEFAULT_AUTOMATION_BACKLOG_SETTINGS } from './automation-backlog-types'

const NOW = Date.UTC(2026, 11, 10, 15, 0)
const MIN = 60_000
const NOON = 12 * 60
const THREE_AM = 3 * 60

function claude(
  session: { used: number; resetsInMin: number },
  weeklyUsed = 40
): ProviderRateLimits {
  return {
    provider: 'claude',
    session: {
      usedPercent: session.used,
      windowMinutes: 300,
      resetsAt: NOW + session.resetsInMin * MIN,
      resetDescription: null
    },
    weekly: {
      usedPercent: weeklyUsed,
      windowMinutes: 10080,
      resetsAt: NOW + 3 * 24 * 60 * MIN,
      resetDescription: null
    },
    updatedAt: NOW,
    error: null,
    status: 'ok'
  }
}

function decide(
  overrides: Partial<Parameters<typeof decideAutomationBacklogPull>[0]> = {}
): ReturnType<typeof decideAutomationBacklogPull> {
  return decideAutomationBacklogPull({
    settings: { ...DEFAULT_AUTOMATION_BACKLOG_SETTINGS, enabled: true },
    now: NOW,
    localMinutes: NOON,
    limits: claude({ used: 30, resetsInMin: 30 }),
    running: 0,
    queued: 3,
    ...overrides
  })
}

describe('decideAutomationBacklogPull', () => {
  it('starts nothing unless the person turned the backlog on', () => {
    expect(
      decide({ settings: DEFAULT_AUTOMATION_BACKLOG_SETTINGS, localMinutes: THREE_AM })
    ).toEqual({ pull: 0, reason: 'disabled' })
  })

  it('pulls up to the concurrency limit when the session window is about to reset with quota left', () => {
    expect(decide()).toEqual({ pull: 1, reason: 'near-reset' })
    expect(
      decide({
        settings: { ...DEFAULT_AUTOMATION_BACKLOG_SETTINGS, enabled: true, maxConcurrent: 3 },
        running: 1
      })
    ).toEqual({ pull: 2, reason: 'near-reset' })
    expect(decide({ running: 1 })).toEqual({ pull: 0, reason: 'full' })
  })

  it('waits while the reset is far, the window is mostly used, or the reading is from a window that already reset', () => {
    expect(decide({ limits: claude({ used: 30, resetsInMin: 61 }) }).pull).toBe(0)
    expect(decide({ limits: claude({ used: 81, resetsInMin: 30 }) }).pull).toBe(0)
    expect(decide({ limits: claude({ used: 30, resetsInMin: -1 }) })).toEqual({
      pull: 0,
      reason: 'outside-window'
    })
    expect(decide({ limits: null })).toEqual({ pull: 0, reason: 'outside-window' })
  })

  it('runs in the night window, including one that crosses midnight, and not outside it', () => {
    const far = claude({ used: 10, resetsInMin: 240 })
    expect(decide({ limits: far, localMinutes: THREE_AM })).toEqual({ pull: 1, reason: 'night' })
    expect(decide({ limits: far, localMinutes: 6 * 60 }).pull).toBe(0)
    const crossing = { ...DEFAULT_AUTOMATION_BACKLOG_SETTINGS, enabled: true, nightStart: '23:00' }
    expect(decide({ settings: crossing, limits: far, localMinutes: 23 * 60 + 30 }).pull).toBe(1)
    expect(decide({ settings: crossing, limits: far, localMinutes: 22 * 60 }).pull).toBe(0)
  })

  it('never pulls once any account-wide window is spent or nearly spent, even at night', () => {
    expect(
      decide({ limits: claude({ used: 100, resetsInMin: 30 }), localMinutes: THREE_AM })
    ).toEqual({ pull: 0, reason: 'quota-spent' })
    expect(
      decide({ limits: claude({ used: 10, resetsInMin: 30 }, 96), localMinutes: THREE_AM })
    ).toEqual({ pull: 0, reason: 'quota-spent' })
  })
})
