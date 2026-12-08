import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { useAppStore } from '@/store'
import { installWindowVisibilityInterval } from '@/lib/window-activity/window-visibility-interval'
import { getRuntimeGitHistory } from '@/runtime/source-control/git/runtime-git-status-client'
import { getRuntimeGitBranchCompare } from '@/runtime/source-control/git/runtime-git-diff-client'
import { resolveDeleteTargetGitContext } from '../sidebar/workspace-actions/deletion/use-delete-worktree-status-hydration'
import type { BranchLane } from './project-branch-lanes'

export type BranchCommit = { id: string; timestamp: number; subject: string }

export type BranchLaneGit = {
  status: 'ready' | 'error'
  ahead: number
  behind: number
  added: number
  removed: number
  /** Oldest first: the main checkout's latest commits, or a branch's commits its base lacks. */
  commits: BranchCommit[]
  /** More commits exist than `commits` holds. */
  more: boolean
}

const COMMITS_PER_LANE = 6
const REFRESH_MS = 60_000

async function loadLaneGit(lane: BranchLane): Promise<BranchLaneGit> {
  const context = resolveDeleteTargetGitContext(lane.worktree, useAppStore.getState().repos)
  if (!context) {
    throw new Error('The worktree host is unavailable.')
  }
  const baseRef = lane.baseRef
  const [history, compare] = await Promise.all([
    getRuntimeGitHistory(
      context,
      baseRef ? { branchOnly: true, baseRef, limit: COMMITS_PER_LANE } : { limit: COMMITS_PER_LANE }
    ),
    baseRef ? getRuntimeGitBranchCompare(context, baseRef, 'background') : null
  ])
  const range = history.branch && 'ahead' in history.branch ? history.branch : null
  const summary = compare?.summary.status === 'ready' ? compare.summary : null
  let added = 0
  let removed = 0
  for (const entry of compare?.entries ?? []) {
    added += entry.added ?? 0
    removed += entry.removed ?? 0
  }
  return {
    status: 'ready',
    ahead: range?.ahead ?? summary?.commitsAhead ?? 0,
    behind: range?.behind ?? summary?.commitsBehind ?? 0,
    added,
    removed,
    commits: history.items
      .map((item) => ({ id: item.id, timestamp: item.timestamp ?? 0, subject: item.subject }))
      .toReversed(),
    more: history.hasMore
  }
}

const FAILED: BranchLaneGit = {
  status: 'error',
  ahead: 0,
  behind: 0,
  added: 0,
  removed: 0,
  commits: [],
  more: false
}

/** Reads each lane's commits and counts from its worktree's own host, refreshing while the window is visible. */
export function useProjectBranchGit(lanes: readonly BranchLane[]): Record<string, BranchLaneGit> {
  const [byLane, setByLane] = useState<Record<string, BranchLaneGit>>({})
  // Refetch when a lane's head or base moves, not on every store tick.
  const key = useMemo(
    () => lanes.map((lane) => `${lane.id}@${lane.worktree.head}:${lane.baseRef ?? ''}`).join('|'),
    [lanes]
  )
  const currentLanes = useEffectEvent(() => lanes)

  useEffect(() => {
    let cancelled = false
    const run = (): void => {
      for (const lane of currentLanes()) {
        void loadLaneGit(lane)
          .catch(() => FAILED)
          .then((git) => {
            if (!cancelled) {
              setByLane((current) => ({ ...current, [lane.id]: git }))
            }
          })
      }
    }
    run()
    const uninstall = installWindowVisibilityInterval({ run, intervalMs: REFRESH_MS })
    return () => {
      cancelled = true
      uninstall()
    }
  }, [key])

  return byLane
}
