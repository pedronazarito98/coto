import { GitBranch, GitMerge, GitPullRequest, GitPullRequestDraft } from 'lucide-react'
import {
  dashboardCardDisplayState,
  type DashboardCard
} from '../../../../shared/agent-status/presentation/dashboard-snapshot'
import type { GitHubWorkItem } from '../../../../shared/github/work-items/work-item-types'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { formatUiRelativeTime } from '@/i18n/relative-time-format'
import { cn } from '@/lib/class-names'
import { AgentStateDot } from '@/components/agent/status/AgentStateDot'
import { AgentTypeIcon } from '@/components/agent/icons/agent-type-icon'
import { HOME_CARD_CLASS } from '../home/home-card'
import { homeSessionTitle } from '../home/home-session-state'
import {
  pullRequestChecks,
  pullRequestRepoLabel,
  pullRequestReviewBadge
} from './pull-request-presentation'

export function PullRequestIcon({
  item,
  className
}: {
  item: GitHubWorkItem
  className?: string
}): React.JSX.Element {
  const Icon =
    item.state === 'merged'
      ? GitMerge
      : item.state === 'draft'
        ? GitPullRequestDraft
        : GitPullRequest
  return (
    <Icon
      aria-hidden
      className={cn(
        'size-4 shrink-0',
        item.state === 'merged'
          ? 'text-callout-important'
          : item.state === 'draft'
            ? 'text-muted-foreground'
            : 'text-status-success',
        className
      )}
    />
  )
}

export function PullRequestDiffStat({ item }: { item: GitHubWorkItem }): React.JSX.Element | null {
  if (item.additions === undefined && item.deletions === undefined) {
    return null
  }
  return (
    <span className="shrink-0 font-mono text-xs font-medium tabular-nums">
      <span className="text-status-success">+{item.additions ?? 0}</span>{' '}
      <span className="text-destructive">−{item.deletions ?? 0}</span>
    </span>
  )
}

export function PullRequestSessionLabel({ card }: { card: DashboardCard }): React.JSX.Element {
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-xs">
      <span className="flex size-4.5 shrink-0 items-center justify-center rounded-md bg-muted">
        <AgentTypeIcon agentType={card.agentType} size={12} />
      </span>
      <span className="min-w-0 truncate">{homeSessionTitle(card)}</span>
      <AgentStateDot state={dashboardCardDisplayState(card)} title={null} />
    </span>
  )
}

export function PullRequestCard({
  item,
  session,
  selected,
  now,
  onSelect
}: {
  item: GitHubWorkItem
  session: DashboardCard | undefined
  selected: boolean
  now: number
  onSelect: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  const badge = pullRequestReviewBadge(item, t)
  const checks = pullRequestChecks(item.checksSummary, t)
  const updatedAt = Date.parse(item.updatedAt)
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        HOME_CARD_CLASS,
        'flex min-w-0 flex-col gap-2.5 p-4 text-left transition-colors hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
        selected && 'ring-2 ring-ring'
      )}
    >
      <span className="flex items-center gap-2">
        <PullRequestIcon item={item} />
        <span className="min-w-0 truncate font-mono text-xs text-muted-foreground">
          {pullRequestRepoLabel(item)}
        </span>
        <span
          className={cn(
            'ml-auto inline-flex h-5.5 shrink-0 items-center rounded-full border px-2 text-xs font-medium',
            badge.className
          )}
        >
          {badge.label}
        </span>
      </span>
      <span className="line-clamp-2 text-sm font-semibold">{item.title}</span>
      <span className="flex min-w-0 items-center gap-2">
        {item.branchName ? (
          <span className="flex min-w-0 items-center gap-1 font-mono text-xs text-muted-foreground">
            <GitBranch className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">{item.branchName}</span>
          </span>
        ) : null}
        <span className="ml-auto">
          <PullRequestDiffStat item={item} />
        </span>
      </span>
      <span className="mt-auto flex min-w-0 items-center gap-2 border-t border-border pt-2.5">
        {session ? (
          <PullRequestSessionLabel card={session} />
        ) : (
          <span className="min-w-0 truncate text-xs text-muted-foreground">
            {item.author
              ? t('auto.components.pullRequests.openedBy', 'opened by {{author}}', {
                  author: item.author
                })
              : null}
          </span>
        )}
        <span className="ml-auto flex shrink-0 items-center gap-1.5 text-xs">
          {checks ? (
            <span className={cn('inline-flex items-center gap-1', checks.className)}>
              <checks.icon className="size-3.5" aria-hidden />
              {checks.label}
            </span>
          ) : null}
          {Number.isFinite(updatedAt) ? (
            <span className="text-muted-foreground">
              {checks ? '· ' : ''}
              {formatUiRelativeTime(updatedAt - now, intlLocale)}
            </span>
          ) : null}
        </span>
      </span>
    </button>
  )
}
