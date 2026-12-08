import type {
  DashboardCard,
  DashboardCardReview,
  DashboardCardWorkspaceKind,
  DashboardWorkspace
} from '../../../../shared/agent-status/presentation/dashboard-snapshot'
import { homeSessionState, type HomeSessionState } from '../home/home-session-state'

export type AgentMapWorktreeFacts = {
  branch: string
  isMainWorktree: boolean
}

export type AgentMapArea = {
  worktreeId: string
  label: string
  kind: DashboardCardWorkspaceKind
  isMain: boolean
  /** Index into the lane palette; null for the main checkout. */
  lane: number | null
  parentWorktreeId: string | null
  review?: DashboardCardReview
  sessions: DashboardCard[]
  children: AgentMapArea[]
}

export type AgentMapModel = {
  main: AgentMapArea | null
  roots: AgentMapArea[]
  areasById: ReadonlyMap<string, AgentMapArea>
  worktreeCount: number
  sessionCount: number
  subagentCount: number
}

export const AGENT_MAP_LANE_COUNT = 5

const STATE_RANK: Record<HomeSessionState, number> = {
  attention: 0,
  working: 1,
  failed: 2,
  unread: 3,
  done: 4,
  idle: 5
}

function bySessionUrgency(a: DashboardCard, b: DashboardCard): number {
  const rank = STATE_RANK[homeSessionState(a)] - STATE_RANK[homeSessionState(b)]
  return rank !== 0 ? rank : b.stateChangedAt - a.stateChangedAt
}

function shortBranch(branch: string): string {
  return branch.replace(/^refs\/heads\//, '')
}

function latestChange(area: AgentMapArea): number {
  let latest = 0
  for (const card of area.sessions) {
    latest = Math.max(latest, card.stateChangedAt, card.startedAt)
  }
  for (const child of area.children) {
    latest = Math.max(latest, latestChange(child))
  }
  return latest
}

/** Nest one project's live workspaces by lineage; only branches that hold a session (or lead to one) are drawn. */
export function buildAgentMapModel(args: {
  repoId: string
  cards: readonly DashboardCard[]
  workspaces: readonly DashboardWorkspace[]
  worktreeFacts: ReadonlyMap<string, AgentMapWorktreeFacts>
}): AgentMapModel {
  const { repoId, worktreeFacts } = args
  const cards = args.cards.filter((card) => card.repoId === repoId)
  const workspaces = new Map<string, DashboardWorkspace>()
  for (const workspace of args.workspaces) {
    if (workspace.repoId === repoId) {
      workspaces.set(workspace.worktreeId, workspace)
    }
  }
  for (const card of cards) {
    if (!workspaces.has(card.worktreeId)) {
      workspaces.set(card.worktreeId, {
        repoId,
        worktreeId: card.worktreeId,
        repoName: card.repoName,
        worktreeName: card.worktreeName,
        parentWorktreeId: card.parentWorktreeId,
        hostKind: card.hostKind ?? 'local',
        executionHostId: card.executionHostId ?? 'local',
        workspaceKind: card.workspaceKind ?? 'worktree',
        review: card.review
      })
    }
  }

  const sessionsByWorktree = new Map<string, DashboardCard[]>()
  for (const card of cards) {
    const list = sessionsByWorktree.get(card.worktreeId) ?? []
    list.push(card)
    sessionsByWorktree.set(card.worktreeId, list)
  }

  const parentOf = (worktreeId: string): string | null => {
    const parent = workspaces.get(worktreeId)?.parentWorktreeId
    return parent && parent !== worktreeId && workspaces.has(parent) ? parent : null
  }

  // A worktree is drawn when it, or a descendant, has a session; the main checkout always is.
  const drawn = new Set<string>()
  for (const worktreeId of sessionsByWorktree.keys()) {
    let current: string | null = worktreeId
    while (current && !drawn.has(current)) {
      drawn.add(current)
      current = parentOf(current)
    }
  }
  let mainId: string | null = null
  for (const [worktreeId] of workspaces) {
    if (worktreeFacts.get(worktreeId)?.isMainWorktree) {
      mainId = worktreeId
      drawn.add(worktreeId)
      break
    }
  }

  const areasById = new Map<string, AgentMapArea>()
  for (const worktreeId of drawn) {
    const workspace = workspaces.get(worktreeId)!
    const facts = worktreeFacts.get(worktreeId)
    areasById.set(worktreeId, {
      worktreeId,
      label: facts?.branch ? shortBranch(facts.branch) : workspace.worktreeName,
      kind: workspace.workspaceKind,
      isMain: worktreeId === mainId,
      lane: null,
      parentWorktreeId: worktreeId === mainId ? null : parentOf(worktreeId),
      review: workspace.review,
      sessions: (sessionsByWorktree.get(worktreeId) ?? []).sort(bySessionUrgency),
      children: []
    })
  }

  const roots: AgentMapArea[] = []
  for (const area of areasById.values()) {
    if (area.isMain) {
      continue
    }
    // Branches cut from the main checkout sit beside it, not inside its strip.
    const parent = area.parentWorktreeId ? areasById.get(area.parentWorktreeId) : undefined
    if (parent && !parent.isMain) {
      parent.children.push(area)
    } else {
      roots.push(area)
    }
  }

  const sortTree = (list: AgentMapArea[]): void => {
    list.sort((a, b) => latestChange(b) - latestChange(a) || a.label.localeCompare(b.label))
    for (const area of list) {
      sortTree(area.children)
    }
  }
  sortTree(roots)

  let lane = 0
  const assignLanes = (list: AgentMapArea[]): void => {
    for (const area of list) {
      area.lane = lane++ % AGENT_MAP_LANE_COUNT
      assignLanes(area.children)
    }
  }
  assignLanes(roots)

  return {
    main: mainId ? (areasById.get(mainId) ?? null) : null,
    roots,
    areasById,
    worktreeCount: areasById.size,
    sessionCount: cards.length,
    subagentCount: cards.reduce((sum, card) => sum + (card.subagents?.length ?? 0), 0)
  }
}

export function sortByUrgency(cards: readonly DashboardCard[]): DashboardCard[] {
  return [...cards].sort(bySessionUrgency)
}

/** The card the detail panel opens on: whoever waits for the user, else the busiest. */
export function defaultAgentMapSelection(cards: readonly DashboardCard[]): DashboardCard | null {
  return sortByUrgency(cards)[0] ?? null
}
