// Source Control opens the combined diff and asks the diff view of that worktree to start the tour.
const REQUEST_TTL_MS = 15_000
let pending: { worktreeId: string; at: number } | null = null
const listeners = new Set<() => void>()

export function requestDiffTour(worktreeId: string): void {
  pending = { worktreeId, at: Date.now() }
  listeners.forEach((listener) => listener())
}

/** Whether a fresh request waits for this worktree; it stays until {@link takeDiffTourRequest}. */
export function hasDiffTourRequest(worktreeId: string): boolean {
  return (
    pending !== null &&
    pending.worktreeId === worktreeId &&
    Date.now() - pending.at < REQUEST_TTL_MS
  )
}

/** True once for the worktree that asked; a request nobody claimed in time is dropped. */
export function takeDiffTourRequest(worktreeId: string): boolean {
  const fresh = hasDiffTourRequest(worktreeId)
  if (pending?.worktreeId === worktreeId) {
    pending = null
  }
  return fresh
}

export function subscribeDiffTourRequests(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
