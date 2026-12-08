import { useState } from 'react'
import {
  ChevronRight,
  ExternalLink,
  GitBranch,
  GitPullRequest,
  MessageSquare,
  Sparkles
} from 'lucide-react'
import type { DashboardCard } from '../../../../shared/agent-status/presentation/dashboard-snapshot'
import type { GitHubWorkItem } from '../../../../shared/github/work-items/work-item-types'
import { getBrokenChecks } from '../../../../shared/source-control/checks/pr-checks-fix-prompt'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { formatUiRelativeTime } from '@/i18n/relative-time-format'
import { cn } from '@/lib/class-names'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { AgentTypeIcon } from '@/components/agent/icons/agent-type-icon'
import { HOME_CARD_CLASS, HomeRailCard } from '../home/home-card'
import {
  HOME_SESSION_STATE_TEXT,
  homeSessionState,
  homeSessionStateLabel,
  homeSessionTitle
} from '../home/home-session-state'
import { PullRequestDiffStat, PullRequestIcon } from './PullRequestCard'
import { PullRequestPreviewChecks } from './PullRequestPreviewChecks'
import { pullRequestRepoLabel, pullRequestReviewBadge } from './pull-request-presentation'
import { usePullRequestChecks } from './use-pull-request-checks'
import {
  openPullRequestSession,
  openWorkItemInCoto,
  sendCheckFailuresToAgent
} from './pull-request-actions'

function PreviewHeader({ item, now }: { item: GitHubWorkItem; now: number }): React.JSX.Element {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  const openedAt = Date.parse(item.createdAt ?? '')
  const githubLabel = t('auto.components.pullRequests.openOnGitHub', 'Open on GitHub')
  return (
    <article className={cn(HOME_CARD_CLASS, 'flex flex-col gap-2.5 p-4')}>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <PullRequestIcon item={item} className="size-3.5" />
        <span className="min-w-0 truncate">
          {pullRequestRepoLabel(item)}
          {Number.isFinite(openedAt)
            ? ` · ${t('auto.components.pullRequests.opened', 'opened {{when}}', {
                when: formatUiRelativeTime(openedAt - now, intlLocale)
              })}`
            : null}
        </span>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              className="ml-auto"
              aria-label={githubLabel}
              onClick={(event) => openAppHttpLink(item.url, { event })}
            >
              <ExternalLink />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" sideOffset={4}>
            {githubLabel}
          </TooltipContent>
        </Tooltip>
      </div>
      <h2 className="text-base leading-snug font-semibold">{item.title}</h2>
      <div className="flex min-w-0 items-center gap-2 text-xs">
        {item.branchName ? (
          <span className="inline-flex h-5.5 min-w-0 items-center gap-1 rounded-full border border-border bg-muted px-2 font-mono">
            <GitBranch className="size-3 shrink-0" aria-hidden />
            <span className="truncate">{item.branchName}</span>
          </span>
        ) : null}
        {item.baseRefName ? (
          <span className="shrink-0 text-muted-foreground">
            → <span className="font-mono">{item.baseRefName}</span>
          </span>
        ) : null}
        <span className="ml-auto">
          <PullRequestDiffStat item={item} />
        </span>
      </div>
    </article>
  )
}

function PreviewSession({ session }: { session: DashboardCard | undefined }): React.JSX.Element {
  const t = useTranslate()
  const state = session ? homeSessionState(session) : null
  return (
    <HomeRailCard title={t('auto.components.pullRequests.sessionCard', 'Session that opened it')}>
      {session && state ? (
        <button
          type="button"
          onClick={() => openPullRequestSession(session)}
          className="-mx-2 flex items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-accent"
        >
          <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted">
            <AgentTypeIcon agentType={session.agentType} size={15} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate text-[13px] font-medium">{homeSessionTitle(session)}</span>
            <span className={cn('truncate text-xs', HOME_SESSION_STATE_TEXT[state])}>
              {homeSessionStateLabel(state, t)}
              {session.subagents?.length
                ? ` · ${t('auto.components.pullRequests.subagents', '{{count}} subagents', {
                    count: session.subagents.length,
                    defaultValue_one: '{{count}} subagent'
                  })}`
                : null}
            </span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      ) : (
        <p className="text-[13px] text-muted-foreground">
          {t(
            'auto.components.pullRequests.noSession',
            'No Coto session is linked to this pull request.'
          )}
        </p>
      )}
    </HomeRailCard>
  )
}

function PreviewReview({ item }: { item: GitHubWorkItem }): React.JSX.Element {
  const t = useTranslate()
  const badge = pullRequestReviewBadge(item, t)
  const reviewed = (item.latestReviews ?? []).map((review) => review.login)
  const requested = (item.reviewRequests ?? []).map((user) => user.login)
  const detail =
    reviewed.length > 0
      ? t('auto.components.pullRequests.reviewedBy', 'reviewed by {{names}}', {
          names: reviewed.join(', ')
        })
      : requested.length > 0
        ? t('auto.components.pullRequests.reviewRequestedFrom', 'requested from {{names}}', {
            names: requested.join(', ')
          })
        : t('auto.components.pullRequests.noReviewers', 'no reviewers yet')
  return (
    <HomeRailCard title={t('auto.components.pullRequests.review', 'Review')}>
      <div className="flex min-w-0 items-center gap-2">
        <span
          className={cn(
            'inline-flex h-5.5 shrink-0 items-center rounded-full border px-2 text-xs font-medium',
            badge.className
          )}
        >
          {badge.label}
        </span>
        <span className="min-w-0 truncate text-xs text-muted-foreground">{detail}</span>
      </div>
    </HomeRailCard>
  )
}

export function PullRequestPreview({
  item,
  session,
  now
}: {
  item: GitHubWorkItem
  session: DashboardCard | undefined
  now: number
}): React.JSX.Element {
  const t = useTranslate()
  const checksState = usePullRequestChecks(item)
  const [fixing, setFixing] = useState(false)
  const broken = checksState.status === 'loaded' ? getBrokenChecks(checksState.checks) : []
  return (
    <div className="flex min-h-full flex-col gap-3">
      <PreviewHeader item={item} now={now} />
      <PreviewSession session={session} />
      <PullRequestPreviewChecks state={checksState} />
      <PreviewReview item={item} />
      <div className="mt-auto flex flex-col gap-2 pt-2">
        {broken.length > 0 && checksState.status === 'loaded' && item.state !== 'merged' ? (
          <Button
            disabled={fixing}
            onClick={() => void sendCheckFailuresToAgent(item, checksState.checks, setFixing)}
          >
            <Sparkles />
            {t('auto.components.pullRequests.fixChecks', 'Send the failure to an agent to fix')}
          </Button>
        ) : null}
        <div className="grid grid-cols-3 gap-1.5">
          <Button
            variant="outline"
            size="sm"
            disabled={!session}
            onClick={() => session && openPullRequestSession(session)}
          >
            <MessageSquare />
            {t('auto.components.pullRequests.session', 'Session')}
          </Button>
          <Button variant="outline" size="sm" onClick={() => openWorkItemInCoto(item)}>
            <GitPullRequest />
            {t('auto.components.pullRequests.review', 'Review')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={(event) => openAppHttpLink(item.url, { event })}
          >
            <ExternalLink />
            {t('auto.components.pullRequests.github', 'GitHub')}
          </Button>
        </div>
      </div>
    </div>
  )
}
