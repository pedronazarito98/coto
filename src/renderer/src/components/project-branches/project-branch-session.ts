import { formatAgentTypeLabel } from '../../../../shared/agent-status/presentation/agent-type-label'
import type { DashboardCard } from '../../../../shared/agent-status/presentation/dashboard-snapshot'
import type { Translate } from '@/i18n/use-translate'
import {
  homeSessionState,
  homeSessionTitle,
  type HomeSessionState
} from '../home/home-session-state'
import type { BranchLane } from './project-branch-lanes'

export type LaneSession = {
  card: DashboardCard | null
  state: HomeSessionState
  title: string
  subagents: number
}

export function laneSession(lane: BranchLane): LaneSession {
  const card = lane.cards[0] ?? null
  return {
    card,
    state: card ? homeSessionState(card) : 'idle',
    title: card ? homeSessionTitle(card) : lane.worktree.displayName || lane.branchName,
    subagents: lane.cards.reduce((sum, each) => sum + (each.subagents?.length ?? 0), 0)
  }
}

export function subagentCountLabel(count: number, t: Translate): string {
  return t('auto.components.projectBranches.subagents', '{{count}} sub', { count })
}

/** "Claude · PR #41 · 3 subagents", or the pending question when the session waits on you. */
export function laneSessionDetail(session: LaneSession, lane: BranchLane, t: Translate): string {
  const card = session.card
  const parts: string[] = []
  if (card) {
    parts.push(formatAgentTypeLabel(card.agentType))
  }
  const review = card?.review?.number ?? lane.worktree.linkedPR
  if (review) {
    parts.push(t('auto.components.projectBranches.pr', 'PR #{{number}}', { number: review }))
  }
  if (session.state === 'attention' && card?.askSummary) {
    parts.push(card.askSummary)
  } else if (session.subagents > 0) {
    parts.push(
      t('auto.components.projectBranches.subagentsLong', '{{count}} subagents', {
        count: session.subagents,
        defaultValue_one: '{{count}} subagent'
      })
    )
  }
  if (lane.cards.length > 1) {
    parts.push(
      t('auto.components.projectBranches.sessions', '{{count}} sessions', {
        count: lane.cards.length,
        defaultValue_one: '{{count}} session'
      })
    )
  }
  // Without a session the state line already says so; name the checkout's folder instead.
  return parts.length > 0 ? parts.join(' · ') : (lane.worktree.path.split(/[\\/]/).at(-1) ?? '')
}

/** "↑3 ↓1 on main", with only the arrows that have commits. */
export function aheadBehindLabel(ahead: number, behind: number): string {
  const parts: string[] = []
  if (ahead > 0) {
    parts.push(`↑${ahead}`)
  }
  if (behind > 0) {
    parts.push(`↓${behind}`)
  }
  return parts.join(' ')
}
