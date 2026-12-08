import { useAppStore } from '@/store'
import { activateAndRevealWorkspace } from '@/lib/workspace/activation/worktree-activation'
import { openWorkspaceSideBySide } from '@/lib/workspace/side-by-side/side-by-side-actions'
import { revealDashboardAgent } from '../dashboard/navigation/reveal-dashboard-agent'
import type { BranchLane } from './project-branch-lanes'

/** Opens the lane's leading session, or its worktree when it has none. */
export function openBranchLane(lane: BranchLane): void {
  const card = lane.cards[0]
  const opened = card
    ? revealDashboardAgent(card)
    : activateAndRevealWorkspace(lane.worktree.id, { executionHostId: lane.worktree.hostId })
  const state = useAppStore.getState()
  if (opened !== false && state.activeView === 'project-branches') {
    state.setActiveView('terminal')
  }
}

/** Worktrees whose leading session is working or waiting on you, most recently changed first. */
export function activeLaneWorktreeIds(lanes: readonly BranchLane[]): string[] {
  return lanes
    .filter((lane) => {
      const bucket = lane.cards[0]?.bucket
      return bucket === 'working' || bucket === 'attention'
    })
    .sort((a, b) => (b.cards[0]?.stateChangedAt ?? 0) - (a.cards[0]?.stateChangedAt ?? 0))
    .map((lane) => lane.worktree.id)
}

/** The main area holds two columns, so this opens the two most recent active worktrees. */
export function openActiveLanesSideBySide(lanes: readonly BranchLane[]): void {
  const [left, right] = activeLaneWorktreeIds(lanes)
  if (!left || !right || activateAndRevealWorkspace(left) === false) {
    return
  }
  useAppStore.getState().setActiveView('terminal')
  openWorkspaceSideBySide(right)
}
