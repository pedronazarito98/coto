import { useEffect, useMemo, useState } from 'react'
import { GitPullRequest, GitPullRequestDraft } from 'lucide-react'
import type { GitHubWorkItem } from '../../../../shared/github/work-items/work-item-types'
import { isFolderRepo } from '../../../../shared/repository/repo-kind'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { useAppStore } from '@/store'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { getTaskPageGitHubRepoArgs } from '../task-page/task-page-source-context'
import { HomeRailCard } from './home-card'

const MY_OPEN_PRS_QUERY = 'is:pr is:open author:@me'
const PR_LIMIT = 8

type PrStatus = { label: string; className: string }

export function homePullRequestStatus(item: GitHubWorkItem, t: Translate): PrStatus {
  if (item.state === 'draft') {
    return {
      label: t('auto.components.home.pr.draft', 'Draft'),
      className: 'text-muted-foreground'
    }
  }
  if (item.checksSummary?.state === 'failure') {
    return {
      label: t('auto.components.home.pr.checksFailed', 'Checks failed'),
      className: 'text-destructive'
    }
  }
  if (item.reviewDecision === 'CHANGES_REQUESTED') {
    return {
      label: t('auto.components.home.pr.changesRequested', 'Changes requested'),
      className: 'text-agent-question-text'
    }
  }
  if (item.reviewDecision === 'APPROVED') {
    return {
      label: t('auto.components.home.pr.approved', 'Approved'),
      className: 'text-status-success'
    }
  }
  if (item.checksSummary?.state === 'pending') {
    return {
      label: t('auto.components.home.pr.checksRunning', 'Checks running'),
      className: 'text-status-warning-text'
    }
  }
  return {
    label: t('auto.components.home.pr.inReview', 'In review'),
    className: 'text-muted-foreground'
  }
}

function PullRequestRow({ item }: { item: GitHubWorkItem }): React.JSX.Element {
  const t = useTranslate()
  const status = homePullRequestStatus(item, t)
  const Icon = item.state === 'draft' ? GitPullRequestDraft : GitPullRequest
  return (
    <li>
      <button
        type="button"
        onClick={(event) => openAppHttpLink(item.url, { event })}
        className="-mx-2 flex w-[calc(100%+1rem)] items-start gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent"
      >
        <Icon
          className={cn(
            'mt-0.5 size-4 shrink-0',
            item.state === 'draft' ? 'text-muted-foreground' : 'text-status-success'
          )}
          aria-hidden
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px]">{item.title}</span>
          <span className="flex items-center gap-1.5 text-xs">
            <span className="min-w-0 truncate text-muted-foreground">
              {item.prRepo ? item.prRepo.repo : ''}#{item.number}
            </span>
            <span className={cn('ml-auto shrink-0 font-medium', status.className)}>
              {status.label}
            </span>
          </span>
        </span>
      </button>
    </li>
  )
}

export function HomePullRequestsCard(): React.JSX.Element | null {
  const t = useTranslate()
  const repos = useAppStore((s) => s.repos)
  const fetchWorkItemsAcrossRepos = useAppStore((s) => s.fetchWorkItemsAcrossRepos)
  const gitRepos = useMemo(() => repos.filter((repo) => !isFolderRepo(repo)), [repos])
  const [items, setItems] = useState<GitHubWorkItem[] | null>(null)

  useEffect(() => {
    if (gitRepos.length === 0) {
      setItems([])
      return
    }
    let stale = false
    void fetchWorkItemsAcrossRepos(
      getTaskPageGitHubRepoArgs(gitRepos, new Set()),
      PR_LIMIT,
      PR_LIMIT,
      MY_OPEN_PRS_QUERY
    )
      .then((result) => {
        if (!stale) {
          setItems(result?.items.filter((item) => item.type === 'pr') ?? [])
        }
      })
      .catch(() => {
        if (!stale) {
          setItems([])
        }
      })
    return () => {
      stale = true
    }
  }, [fetchWorkItemsAcrossRepos, gitRepos])

  if (gitRepos.length === 0) {
    return null
  }
  return (
    <HomeRailCard
      title={t('auto.components.home.pullRequests', 'Pull requests')}
      extra={
        items && items.length > 0 ? <span className="tabular-nums">{items.length}</span> : null
      }
    >
      {items === null ? (
        <LoadingSpinner className="size-4" />
      ) : items.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">
          {t('auto.components.home.noPullRequests', 'No open pull requests by you.')}
        </p>
      ) : (
        <ul className="flex flex-col">
          {items.map((item) => (
            <PullRequestRow key={item.id} item={item} />
          ))}
        </ul>
      )}
    </HomeRailCard>
  )
}
