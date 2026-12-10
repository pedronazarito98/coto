import { create } from 'zustand'
import type { SecondOpinionFinding } from '../../../../../shared/diff-tour/second-opinion-types'

export type SecondOpinionFindingState = SecondOpinionFinding & {
  state: 'open' | 'sent' | 'dismissed'
  /** A later turn changed the lines this finding points at. */
  outdated: boolean
}

export type SecondOpinionReview = {
  turnKey: string
  status: 'reviewing' | 'done' | 'failed'
  reviewerLabel?: string
  error?: string
  findings: SecondOpinionFindingState[]
  at: number
}

export type SecondOpinionThread = {
  /** This chat's own choice; absent follows Settings. */
  enabled?: boolean
  reviews: Record<string, SecondOpinionReview>
}

type SecondOpinionStoreState = { threads: Record<string, SecondOpinionThread> }

const STORAGE_KEY = 'coto.second-opinion.v1'
const MAX_THREADS = 200
const MAX_REVIEWS_PER_THREAD = 10

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// Written by this module only; the shape check keeps an older or damaged entry from crashing the chat.
function isStoredReview(value: unknown): value is SecondOpinionReview {
  return (
    isRecord(value) &&
    typeof value.turnKey === 'string' &&
    typeof value.at === 'number' &&
    (value.status === 'reviewing' || value.status === 'done' || value.status === 'failed') &&
    Array.isArray(value.findings)
  )
}

function load(): Record<string, SecondOpinionThread> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : null
    if (!isRecord(parsed)) {
      return {}
    }
    const threads: Record<string, SecondOpinionThread> = {}
    for (const [id, thread] of Object.entries(parsed)) {
      if (!isRecord(thread) || !isRecord(thread.reviews)) {
        continue
      }
      // A review the app quit during never finishes; the next turn starts a fresh one.
      const reviews: Record<string, SecondOpinionReview> = {}
      for (const [turnKey, review] of Object.entries(thread.reviews)) {
        if (isStoredReview(review) && review.status !== 'reviewing') {
          reviews[turnKey] = review
        }
      }
      threads[id] = {
        ...(typeof thread.enabled === 'boolean' ? { enabled: thread.enabled } : {}),
        reviews
      }
    }
    return threads
  } catch {
    return {}
  }
}

function newest<T extends { at: number }>(entries: [string, T][], keep: number): [string, T][] {
  return entries.sort(([, a], [, b]) => b.at - a.at).slice(0, keep)
}

function persist(threads: Record<string, SecondOpinionThread>): void {
  const kept = newest(
    Object.entries(threads).map(([id, thread]): [string, SecondOpinionThread & { at: number }] => [
      id,
      { ...thread, at: Math.max(0, ...Object.values(thread.reviews).map((review) => review.at)) }
    ]),
    MAX_THREADS
  ).map(([id, { at: _at, ...thread }]) => [
    id,
    {
      ...thread,
      reviews: Object.fromEntries(newest(Object.entries(thread.reviews), MAX_REVIEWS_PER_THREAD))
    }
  ])
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(kept)))
  } catch {
    // Storage full or unavailable: findings still live for this window.
  }
}

export const useSecondOpinionStore = create<SecondOpinionStoreState>(() => ({ threads: load() }))

function updateThread(
  threadId: string,
  update: (thread: SecondOpinionThread) => SecondOpinionThread
): void {
  useSecondOpinionStore.setState((state) => {
    const threads = {
      ...state.threads,
      [threadId]: update(state.threads[threadId] ?? { reviews: {} })
    }
    persist(threads)
    return { threads }
  })
}

export function setSecondOpinionThreadEnabled(threadId: string, enabled: boolean): void {
  updateThread(threadId, (thread) => ({ ...thread, enabled }))
}

export function putSecondOpinionReview(threadId: string, review: SecondOpinionReview): void {
  updateThread(threadId, (thread) => ({
    ...thread,
    reviews: { ...thread.reviews, [review.turnKey]: review }
  }))
}

export function setSecondOpinionFindingState(
  threadId: string,
  turnKey: string,
  findingId: string,
  state: SecondOpinionFindingState['state']
): void {
  updateThread(threadId, (thread) => {
    const review = thread.reviews[turnKey]
    if (!review) {
      return thread
    }
    return {
      ...thread,
      reviews: {
        ...thread.reviews,
        [turnKey]: {
          ...review,
          findings: review.findings.map((finding) =>
            finding.id === findingId ? { ...finding, state } : finding
          )
        }
      }
    }
  })
}

/** Marks earlier turns' findings outdated where `isOutdated` says a newer turn rewrote them. */
export function markSecondOpinionFindingsOutdated(
  threadId: string,
  newerTurnKey: string,
  isOutdated: (finding: SecondOpinionFindingState) => boolean
): void {
  const thread = useSecondOpinionStore.getState().threads[threadId]
  if (!thread) {
    return
  }
  const newerAt = thread.reviews[newerTurnKey]?.at ?? Date.now()
  let changed = false
  const reviews = Object.fromEntries(
    Object.entries(thread.reviews).map(([key, review]) => {
      if (key === newerTurnKey || review.at > newerAt) {
        return [key, review]
      }
      const findings = review.findings.map((finding) => {
        if (finding.outdated || !isOutdated(finding)) {
          return finding
        }
        changed = true
        return { ...finding, outdated: true }
      })
      return [key, { ...review, findings }]
    })
  )
  if (changed) {
    updateThread(threadId, (current) => ({ ...current, reviews }))
  }
}
