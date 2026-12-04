import { useSyncExternalStore } from 'react'
import type { DefaultBranchAutoPullResult } from '../../../../shared/git/remotes/default-branch-auto-pull'

export type DefaultBranchAutoPullRecord = {
  checkoutPath: string
  result: DefaultBranchAutoPullResult
  at: number
}

// Session-only: the last outcome is a quiet status line, not history worth persisting.
const records = new Map<string, DefaultBranchAutoPullRecord>()
const listeners = new Set<() => void>()

export function recordDefaultBranchAutoPullResult(
  repoId: string,
  checkoutPath: string,
  result: DefaultBranchAutoPullResult
): void {
  records.set(repoId, { checkoutPath, result, at: Date.now() })
  for (const listener of listeners) {
    listener()
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useDefaultBranchAutoPullRecord(
  repoId: string
): DefaultBranchAutoPullRecord | undefined {
  return useSyncExternalStore(subscribe, () => records.get(repoId))
}
