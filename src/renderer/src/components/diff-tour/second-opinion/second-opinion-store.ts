import { create } from 'zustand'
import { withOutdatedSecondOpinionFindings } from '../../../../../shared/diff-tour/second-opinion-review'
import type {
  SecondOpinionFinding,
  SecondOpinionTouchedRange
} from '../../../../../shared/diff-tour/second-opinion-types'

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
  /** When the review started; a later-started review's changes can outdate this one's findings. */
  at: number
  /** The lines this turn changed. */
  touched?: SecondOpinionTouchedRange[]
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

function isTouchedRange(value: unknown): value is SecondOpinionTouchedRange {
  return (
    isRecord(value) &&
    typeof value.path === 'string' &&
    (value.oldPath === null || typeof value.oldPath === 'string') &&
    (value.lines === null ||
      (Array.isArray(value.lines) &&
        value.lines.length === 2 &&
        value.lines.every((line) => typeof line === 'number')))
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
          const { touched, ...rest } = review
          reviews[turnKey] = Array.isArray(touched)
            ? { ...rest, touched: touched.filter(isTouchedRange) }
            : rest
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
    reviews: withOutdatedSecondOpinionFindings({ ...thread.reviews, [review.turnKey]: review })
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
