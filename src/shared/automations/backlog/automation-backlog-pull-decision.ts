// When the backlog may start items: an error here spends quota the person meant to keep.
import type { ProviderRateLimits } from '../../agent-usage/rate-limits/rate-limit-types'
import { rateLimitSpentUntil } from '../../agent-usage/rate-limits/rate-limit-spent-windows'
import { parseClockMinutes, type AutomationBacklogSettings } from './automation-backlog-types'

/** The session window counts as about to reset this close to its reset. */
export const BACKLOG_NEAR_RESET_MS = 60 * 60_000
/** Above this, a near-reset window has no quota left over worth spending. */
export const BACKLOG_LEFTOVER_MAX_USED_PERCENT = 80
/** Stop pulling before any account-wide window runs out; running items still use some. */
export const BACKLOG_STOP_USED_PERCENT = 95

export type AutomationBacklogPullReason =
  | 'disabled'
  | 'empty'
  | 'quota-spent'
  | 'outside-window'
  | 'full'
  | 'near-reset'
  | 'night'

export type AutomationBacklogPullDecision = {
  pull: number
  reason: AutomationBacklogPullReason
}

export function isInNightWindow(localMinutes: number, start: string, end: string): boolean {
  const from = parseClockMinutes(start)
  const to = parseClockMinutes(end)
  if (from === null || to === null || from === to) {
    return false
  }
  return from < to
    ? localMinutes >= from && localMinutes < to
    : localMinutes >= from || localMinutes < to
}

function quotaSpent(limits: ProviderRateLimits): boolean {
  if (rateLimitSpentUntil(limits) !== undefined) {
    return true
  }
  return [limits.session, limits.weekly, limits.monthly].some(
    (window) => window && window.usedPercent >= BACKLOG_STOP_USED_PERCENT
  )
}

/** A reading whose reset already passed describes the old window, so it shows nothing. */
function sessionNearResetWithLeftover(limits: ProviderRateLimits | null, now: number): boolean {
  const session = limits?.session
  if (!session || session.resetsAt === null || !Number.isFinite(session.resetsAt)) {
    return false
  }
  const untilReset = session.resetsAt - now
  return (
    untilReset > 0 &&
    untilReset <= BACKLOG_NEAR_RESET_MS &&
    session.usedPercent <= BACKLOG_LEFTOVER_MAX_USED_PERCENT
  )
}

export function decideAutomationBacklogPull(input: {
  settings: AutomationBacklogSettings
  now: number
  /** Minutes since local midnight at `now`. */
  localMinutes: number
  /** The run agent's provider reading; null when unknown. */
  limits: ProviderRateLimits | null
  running: number
  queued: number
}): AutomationBacklogPullDecision {
  const { settings, limits } = input
  if (!settings.enabled) {
    return { pull: 0, reason: 'disabled' }
  }
  if (input.queued <= 0) {
    return { pull: 0, reason: 'empty' }
  }
  if (limits && quotaSpent(limits)) {
    return { pull: 0, reason: 'quota-spent' }
  }
  const reason = sessionNearResetWithLeftover(limits, input.now)
    ? 'near-reset'
    : isInNightWindow(input.localMinutes, settings.nightStart, settings.nightEnd)
      ? 'night'
      : null
  if (!reason) {
    return { pull: 0, reason: 'outside-window' }
  }
  const capacity = settings.maxConcurrent - input.running
  if (capacity <= 0) {
    return { pull: 0, reason: 'full' }
  }
  return { pull: Math.min(capacity, input.queued), reason }
}
