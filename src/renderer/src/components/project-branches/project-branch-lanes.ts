import type { DashboardCard } from '../../../../shared/agent-status/presentation/dashboard-snapshot'
import type { Repo } from '../../../../shared/repository/repo-types'
import type { WorktreeLineage } from '../../../../shared/worktree/lineage-types'
import type { Worktree } from '../../../../shared/worktree/types'
import {
  getCyclicProjectedWorktreeLineageIds,
  getLineageRenderInfo
} from '../../../../shared/sidebar-list/lineage/worktree-lineage-projection'
import { homeSessionState, type HomeSessionState } from '../home/home-session-state'

/** The git history graph's lane tokens, so a branch reads in the same color as in Source Control. */
const LANE_COLOR_TOKENS = [
  '--git-graph-lane-2',
  '--git-graph-lane-4',
  '--git-graph-lane-5',
  '--git-graph-lane-1',
  '--git-graph-lane-3'
] as const

export type BranchLane = {
  id: string
  worktree: Worktree
  branchName: string
  parentLaneId: string | null
  /** Ref the lane's commits are counted against; null for the main checkout. */
  baseRef: string | null
  depth: number
  /** CSS custom property for the lane's color. */
  colorVar: string
  /** Sessions in this worktree, the one to show first leading. */
  cards: DashboardCard[]
  /** This lane or one of its descendants has a session. */
  hasAgents: boolean
}

const STATE_RANK: Record<HomeSessionState, number> = {
  attention: 0,
  working: 1,
  failed: 2,
  unread: 3,
  done: 4,
  idle: 5
}

export function shortRefName(ref: string): string {
  return ref.replace(/^refs\/(heads|remotes)\//, '')
}

function sortCards(cards: DashboardCard[]): DashboardCard[] {
  return [...cards].sort(
    (a, b) =>
      STATE_RANK[homeSessionState(a)] - STATE_RANK[homeSessionState(b)] ||
      b.stateChangedAt - a.stateChangedAt
  )
}

/** One lane per live worktree of the repo, the main checkout first and each child under its parent. */
export function buildBranchLanes({
  repo,
  worktrees,
  lineageById,
  cards
}: {
  repo: Repo
  worktrees: readonly Worktree[]
  lineageById: Readonly<Record<string, WorktreeLineage>>
  cards: readonly DashboardCard[]
}): BranchLane[] {
  const live = worktrees.filter((worktree) => !worktree.isArchived && !worktree.isBare)
  const byId = new Map(live.map((worktree) => [worktree.id, worktree]))
  const cyclic = getCyclicProjectedWorktreeLineageIds(lineageById, byId)
  const main = live.find((worktree) => worktree.isMainWorktree) ?? null
  const mainBranch = main?.branch ? shortRefName(main.branch) : null

  const parentOf = (worktree: Worktree): Worktree | null => {
    const info = getLineageRenderInfo(worktree, lineageById, byId, cyclic)
    if (info.state === 'valid' && !info.parent.isMainWorktree) {
      return info.parent
    }
    return worktree === main ? null : main
  }

  const childrenOf = new Map<string | null, Worktree[]>()
  for (const worktree of live) {
    const parentId = parentOf(worktree)?.id ?? null
    const siblings = childrenOf.get(parentId) ?? []
    siblings.push(worktree)
    childrenOf.set(parentId, siblings)
  }
  for (const siblings of childrenOf.values()) {
    siblings.sort(
      (a, b) =>
        Number(b.isMainWorktree) - Number(a.isMainWorktree) ||
        (a.createdAt ?? 0) - (b.createdAt ?? 0) ||
        a.displayName.localeCompare(b.displayName)
    )
  }

  const cardsByWorktree = new Map<string, DashboardCard[]>()
  for (const card of cards) {
    const list = cardsByWorktree.get(card.worktreeId) ?? []
    list.push(card)
    cardsByWorktree.set(card.worktreeId, list)
  }

  const lanes: BranchLane[] = []
  let colorIndex = 0
  const visit = (worktree: Worktree, parent: Worktree | null, depth: number): boolean => {
    const isMain = worktree === main
    const branchName = worktree.branch ? shortRefName(worktree.branch) : worktree.displayName
    const baseRef = isMain
      ? null
      : parent && !parent.isMainWorktree
        ? shortRefName(parent.branch)
        : (worktree.baseRef ?? repo.worktreeBaseRef ?? mainBranch)
    const lane: BranchLane = {
      id: worktree.id,
      worktree,
      branchName,
      parentLaneId: parent?.id ?? null,
      baseRef,
      depth,
      colorVar: isMain
        ? '--muted-foreground'
        : LANE_COLOR_TOKENS[colorIndex++ % LANE_COLOR_TOKENS.length],
      cards: sortCards(cardsByWorktree.get(worktree.id) ?? []),
      hasAgents: false
    }
    lanes.push(lane)
    let descendantsHaveAgents = false
    for (const child of childrenOf.get(worktree.id) ?? []) {
      descendantsHaveAgents =
        visit(child, worktree, isMain ? depth : depth + 1) || descendantsHaveAgents
    }
    lane.hasAgents = lane.cards.length > 0 || descendantsHaveAgents
    return lane.hasAgents
  }
  for (const root of childrenOf.get(null) ?? []) {
    visit(root, null, 0)
  }
  return lanes
}

/** Lanes to draw: all of them, or only those leading to a session. The main checkout always stays. */
export function visibleBranchLanes(
  lanes: readonly BranchLane[],
  onlyAgents: boolean
): BranchLane[] {
  return onlyAgents
    ? lanes.filter((lane) => lane.hasAgents || lane.worktree.isMainWorktree)
    : [...lanes]
}
