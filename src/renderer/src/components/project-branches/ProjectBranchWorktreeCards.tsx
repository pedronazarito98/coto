import { Plus } from 'lucide-react'
import { dashboardCardDisplayState } from '../../../../shared/agent-status/presentation/dashboard-snapshot'
import type { Repo } from '../../../../shared/repository/repo-types'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { formatUiRelativeTime } from '@/i18n/relative-time-format'
import { cn } from '@/lib/class-names'
import { useAppStore } from '@/store'
import { useNow } from '@/lib/window-activity/use-now'
import { Button } from '@/components/ui/button'
import { AgentStateDot } from '@/components/agent/status/AgentStateDot'
import { DiffLineCounts } from '../right-sidebar/source-control/listing/diff-line-counts'
import { openHeaderCreateComposer } from '../sidebar/worktree-list/rows/header-create-workspace-target'
import { HOME_CARD_CLASS, HomeSection } from '../home/home-card'
import { HOME_SESSION_STATE_TEXT, homeSessionStateLabel } from '../home/home-session-state'
import type { BranchLane } from './project-branch-lanes'
import { openBranchLane } from './project-branch-open'
import { aheadBehindLabel, laneSession, laneSessionDetail } from './project-branch-session'
import { BranchPill } from './ProjectBranchGraphMarks'
import type { BranchLaneGit } from './use-project-branch-git'

const CARD_CLASS = cn(
  HOME_CARD_CLASS,
  'flex min-w-0 flex-col gap-2.5 px-4 py-3.5 text-left transition-[box-shadow,translate] hover:-translate-y-px hover:shadow-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:hover:translate-y-0'
)

function WorktreeCard({
  lane,
  git,
  now
}: {
  lane: BranchLane
  git: BranchLaneGit | undefined
  now: number
}): React.JSX.Element {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  const session = laneSession(lane)
  const card = session.card
  const changedAt = card ? card.stateChangedAt || card.startedAt : lane.worktree.lastActivityAt
  const counts = git ? aheadBehindLabel(git.ahead, git.behind) : ''
  const relation =
    lane.depth > 0
      ? t('auto.components.projectBranches.childCounts', '{{counts}} · child', { counts })
      : t('auto.components.projectBranches.baseCounts', '{{counts}} on {{base}}', {
          counts,
          base: lane.baseRef ?? ''
        })
  let footer = '…'
  if (git) {
    footer = counts ? relation : t('auto.components.projectBranches.upToDate', 'Up to date')
  }
  return (
    <button
      type="button"
      onClick={() => openBranchLane(lane)}
      className={cn(
        CARD_CLASS,
        session.state === 'attention' && 'border-agent-question/25 bg-agent-question/5'
      )}
    >
      <div className="flex w-full items-center gap-2 text-xs">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 font-medium',
            HOME_SESSION_STATE_TEXT[session.state]
          )}
        >
          <AgentStateDot state={card ? dashboardCardDisplayState(card) : 'idle'} title={null} />
          {card
            ? homeSessionStateLabel(session.state, t)
            : t('auto.components.projectBranches.noSession', 'No session')}
        </span>
        {changedAt > 0 ? (
          <span className="ml-auto shrink-0 text-muted-foreground">
            {formatUiRelativeTime(changedAt - now, intlLocale)}
          </span>
        ) : null}
      </div>
      <div className="flex w-full min-w-0 flex-col gap-0.5">
        <span className="truncate text-[14.5px] font-semibold">{session.title}</span>
        <span className="truncate text-[12.5px] text-muted-foreground">
          {laneSessionDetail(session, lane, t)}
        </span>
      </div>
      <div className="flex min-w-0">
        <BranchPill lane={lane} />
      </div>
      <div className="mt-auto flex w-full items-center gap-2 border-t border-border/60 pt-2.5 text-[12.5px] whitespace-nowrap text-muted-foreground">
        <span className="min-w-0 truncate">{footer}</span>
        <span className="ml-auto font-mono">
          <DiffLineCounts added={git?.added} removed={git?.removed} size="sm" />
        </span>
      </div>
    </button>
  )
}

export function ProjectBranchWorktreeCards({
  repo,
  lanes,
  gitByLane
}: {
  repo: Repo
  lanes: readonly BranchLane[]
  gitByLane: Readonly<Record<string, BranchLaneGit | undefined>>
}): React.JSX.Element {
  const t = useTranslate()
  const now = useNow(60_000)
  const openModal = useAppStore((s) => s.openModal)
  const worktreeLanes = lanes.filter((lane) => !lane.worktree.isMainWorktree)
  return (
    <HomeSection
      title={t('auto.components.projectBranches.worktrees', 'Worktrees')}
      count={worktreeLanes.length}
      actions={
        <Button variant="ghost-muted" size="sm" onClick={() => openModal('workspace-cleanup')}>
          {t('auto.components.projectBranches.cleanUp', 'Clean up idle')}
        </Button>
      }
    >
      <div className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-3">
        {worktreeLanes.map((lane) => (
          <WorktreeCard key={lane.id} lane={lane} git={gitByLane[lane.id]} now={now} />
        ))}
        <button
          type="button"
          onClick={() => openHeaderCreateComposer(repo, { pinHost: true })}
          className="flex min-h-36 items-center justify-center gap-2 rounded-xl border border-dashed border-border text-[13.5px] font-medium text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <Plus className="size-4" aria-hidden />
          {t('auto.components.projectBranches.newWorktree', 'New worktree')}
        </button>
      </div>
    </HomeSection>
  )
}
