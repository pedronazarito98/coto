import { dashboardCardDisplayState } from '../../../../shared/agent-status/presentation/dashboard-snapshot'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { AgentStateDot } from '@/components/agent/status/AgentStateDot'
import { HOME_SESSION_STATE_TEXT, homeSessionStateLabel } from '../home/home-session-state'
import { GRAPH_LABEL_WIDTH, type LaneGeometry } from './project-branch-graph-layout'
import type { BranchLane } from './project-branch-lanes'
import { openBranchLane } from './project-branch-open'
import { aheadBehindLabel, laneSession, subagentCountLabel } from './project-branch-session'
import type { BranchLaneGit } from './use-project-branch-git'

/** The colored branch pill shared by the graph and the worktree cards. */
export function BranchPill({ lane }: { lane: BranchLane }): React.JSX.Element {
  return (
    <span
      className="inline-flex h-5.5 max-w-full min-w-0 items-center gap-1.5 rounded-full px-2 font-mono text-xs text-foreground"
      style={{ background: `color-mix(in srgb, var(${lane.colorVar}) 14%, var(--card))` }}
    >
      <span
        aria-hidden
        className="size-[7px] shrink-0 rounded-full"
        style={{ background: `var(${lane.colorVar})` }}
      />
      <span className="min-w-0 truncate">{lane.branchName}</span>
    </span>
  )
}

export function BranchLaneLabel({
  geometry,
  git
}: {
  geometry: LaneGeometry
  git: BranchLaneGit | undefined
}): React.JSX.Element {
  const t = useTranslate()
  const { lane } = geometry
  const indent = 14 + lane.depth * 16
  let detail: string
  if (lane.worktree.isMainWorktree) {
    detail = t('auto.components.projectBranches.mainCheckout', 'Main checkout')
  } else {
    const counts = git ? aheadBehindLabel(git.ahead, git.behind) : '…'
    detail =
      lane.depth > 0
        ? t('auto.components.projectBranches.childDetail', 'child · {{counts}}', { counts })
        : t('auto.components.projectBranches.worktreeDetail', 'worktree · {{counts}} on {{base}}', {
            counts,
            base: lane.baseRef ?? ''
          })
  }
  return (
    <div
      className="absolute flex h-[42px] flex-col items-start justify-center gap-[3px]"
      style={{ left: indent, top: geometry.top + 3, width: GRAPH_LABEL_WIDTH - 30 - indent }}
    >
      <BranchPill lane={lane} />
      <span className="max-w-full truncate pl-1 text-[11.5px] text-muted-foreground">{detail}</span>
    </div>
  )
}

export function BranchLaneHead({ geometry }: { geometry: LaneGeometry }): React.JSX.Element {
  const t = useTranslate()
  const { lane } = geometry
  const session = laneSession(lane)
  const card = session.card
  const review = card?.review?.number ?? lane.worktree.linkedPR
  return (
    <>
      <div
        className="absolute flex size-6 items-center justify-center rounded-full border-2 bg-card"
        style={{
          left: geometry.headX - 12,
          top: geometry.y - 12,
          borderColor: `var(${lane.colorVar})`
        }}
      >
        <AgentStateDot state={card ? dashboardCardDisplayState(card) : 'idle'} size="md" />
      </div>
      <button
        type="button"
        onClick={() => openBranchLane(lane)}
        className="absolute flex h-[30px] max-w-[280px] items-center gap-2 rounded-[10px] border border-border bg-card px-[11px] text-[13px] font-medium whitespace-nowrap shadow-xs transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        style={{ left: geometry.headX + 20, top: geometry.y - 15 }}
      >
        <span className="min-w-0 truncate">{session.title}</span>
        {card ? (
          <span className={cn('shrink-0 text-xs', HOME_SESSION_STATE_TEXT[session.state])}>
            {homeSessionStateLabel(session.state, t)}
          </span>
        ) : (
          <span className="shrink-0 text-xs font-normal text-muted-foreground">
            {t('auto.components.projectBranches.noSession', 'No session')}
          </span>
        )}
        {review ? (
          <span className="shrink-0 text-xs font-normal text-muted-foreground">
            {t('auto.components.projectBranches.pr', 'PR #{{number}}', { number: review })}
          </span>
        ) : session.subagents > 0 ? (
          <span className="shrink-0 text-xs font-normal text-muted-foreground">
            {subagentCountLabel(session.subagents, t)}
          </span>
        ) : null}
      </button>
    </>
  )
}
