import { useEffect, useMemo, useState } from 'react'
import { GitPullRequest } from 'lucide-react'
import type { GitHubWorkItem } from '../../../../shared/github/work-items/work-item-types'
import type { CrossRepoWorkItems } from '@/lib/work-items/github/use-cross-repo-work-items'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { formatUiRelativeTime } from '@/i18n/relative-time-format'
import { useAppStore } from '@/store'
import { useNow } from '@/lib/window-activity/use-now'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { RailPage, RailPageBody, RailPageScroll } from '@/components/rail-page/RailPage'
import { RailPageHeader, RailPageRefreshButton } from '@/components/rail-page/RailPageHeader'
import { homeSessionState } from '../home/home-session-state'
import { PullRequestsToolbar } from './PullRequestsToolbar'
import { PullRequestPreview } from './PullRequestPreview'
import { IssueGrid, PullRequestGroups, PullRequestListState } from './PullRequestSections'
import { usePullRequestLists } from './use-pull-request-lists'
import { usePullRequestSessions } from './use-pull-request-sessions'
import {
  groupPullRequests,
  matchesPullRequestSearch,
  mergePullRequestLists,
  pullRequestKey,
  pullRequestNeedsYou,
  sortPullRequests,
  type PullRequestFilter,
  type PullRequestSort
} from './pull-request-grouping'

type PageTab = 'prs' | 'issues'

function listItems(list: CrossRepoWorkItems): GitHubWorkItem[] {
  return list.status === 'loaded' ? list.items : []
}

function loadedCount(...lists: CrossRepoWorkItems[]): number | null {
  return lists.every((list) => list.status === 'loaded')
    ? lists.reduce((total, list) => total + listItems(list).length, 0)
    : null
}

function useCloseOnEscape(close: () => void): void {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      const target = event.target
      if (
        event.key !== 'Escape' ||
        event.defaultPrevented ||
        (target instanceof HTMLElement &&
          // A search with text clears it first; an empty one lets Escape close the page.
          (target.closest('[role="dialog"], [role="menu"]') ||
            target.dataset.escapeClearsValue === 'true'))
      ) {
        return
      }
      event.preventDefault()
      close()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [close])
}

export default function PullRequestsPage(): React.JSX.Element {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  const closePage = useAppStore((s) => s.closePullRequestsPage)
  const lists = usePullRequestLists()
  const sessions = usePullRequestSessions()
  const now = useNow(60_000)
  const [tab, setTab] = useState<PageTab>('prs')
  const [filter, setFilter] = useState<PullRequestFilter | null>(null)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<PullRequestSort>('updated')
  const [hiddenRepoIds, setHiddenRepoIds] = useState<ReadonlySet<string>>(new Set())
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  useCloseOnEscape(closePage)

  const reviewRequested = useMemo(
    () => new Set(listItems(lists.reviewRequested).map(pullRequestKey)),
    [lists.reviewRequested]
  )
  const open = mergePullRequestLists(listItems(lists.mine), listItems(lists.reviewRequested))
  const needsYou = open.filter((item) => pullRequestNeedsYou(item, reviewRequested))
  const scope: Record<PullRequestFilter | 'all', [GitHubWorkItem[], CrossRepoWorkItems[]]> = {
    all: [open, [lists.mine, lists.reviewRequested]],
    'needs-you': [needsYou, [lists.mine, lists.reviewRequested]],
    mine: [listItems(lists.mine), [lists.mine]],
    team: [listItems(lists.team), [lists.team]],
    merged: [listItems(lists.merged), [lists.merged]]
  }
  const [scopedItems, sources] =
    tab === 'issues' ? [listItems(lists.issues), [lists.issues]] : scope[filter ?? 'all']
  const visible = sortPullRequests(
    scopedItems.filter(
      (item) => !hiddenRepoIds.has(item.repoId) && matchesPullRequestSearch(item, query)
    ),
    sort
  )
  const groups = groupPullRequests(visible, {
    merged: filter === 'merged',
    reviewRequested,
    agentWorking: (item) => {
      const session = sessions.get(pullRequestKey(item))
      return session ? homeSessionState(session) === 'working' : false
    }
  })
  const ordered = groups.flatMap((group) => group.items)
  const selected =
    ordered.find((item) => pullRequestKey(item) === selectedKey) ?? ordered[0] ?? null

  const repoNames = new Intl.ListFormat(intlLocale, { type: 'conjunction' }).format(
    lists.gitRepos.filter((repo) => !hiddenRepoIds.has(repo.id)).map((repo) => repo.displayName)
  )
  const meta = [
    repoNames,
    lists.loadedAt === null
      ? null
      : now - lists.loadedAt < 60_000
        ? t('auto.components.pullRequests.updatedJustNow', 'updated just now')
        : t('auto.components.pullRequests.updated', 'updated {{when}}', {
            when: formatUiRelativeTime(lists.loadedAt - now, intlLocale)
          })
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <RailPage as="main" tabIndex={-1} className="outline-none">
      <RailPageHeader
        title={
          <span className="inline-flex items-center gap-2">
            <GitPullRequest className="size-4" aria-hidden />
            {t('auto.components.sidebar.SidebarNav.pullRequests', 'Pull requests')}
          </span>
        }
        close={{
          label: t('auto.components.pullRequests.close', 'Close Pull requests'),
          tooltip: t('auto.components.pullRequests.close', 'Close Pull requests'),
          onClose: closePage
        }}
        scope={
          <Tabs
            value={tab}
            onValueChange={(value) => setTab(value === 'issues' ? 'issues' : 'prs')}
          >
            <TabsList size="segmented">
              <TabsTrigger value="prs">
                {t('auto.components.pullRequests.prsTab', 'PRs')}
                <span className="tabular-nums text-muted-foreground">
                  {loadedCount(lists.mine, lists.reviewRequested) === null ? '' : open.length}
                </span>
              </TabsTrigger>
              <TabsTrigger value="issues">
                {t('auto.components.pullRequests.issues', 'Issues')}
                <span className="tabular-nums text-muted-foreground">
                  {loadedCount(lists.issues) ?? ''}
                </span>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        }
        meta={meta}
        actions={
          <RailPageRefreshButton
            label={t('auto.components.pullRequests.refresh', 'Refresh')}
            busy={lists.refreshing}
            onRefresh={lists.refresh}
          />
        }
      />
      <PullRequestsToolbar
        query={query}
        onQueryChange={setQuery}
        filters={
          tab === 'issues'
            ? null
            : [
                {
                  id: 'needs-you',
                  label: t('auto.components.pullRequests.group.needsYou', 'Needs you'),
                  count:
                    loadedCount(lists.mine, lists.reviewRequested) === null ? null : needsYou.length
                },
                {
                  id: 'mine',
                  label: t('auto.components.pullRequests.filter.mine', 'My open'),
                  count: loadedCount(lists.mine)
                },
                {
                  id: 'team',
                  label: t('auto.components.pullRequests.filter.team', 'Team'),
                  count: loadedCount(lists.team)
                },
                {
                  id: 'merged',
                  label: t('auto.components.pullRequests.group.merged', 'Merged this week'),
                  count: loadedCount(lists.merged)
                }
              ]
        }
        filter={filter}
        onFilterChange={setFilter}
        repos={lists.gitRepos}
        hiddenRepoIds={hiddenRepoIds}
        onToggleRepo={(repoId) =>
          setHiddenRepoIds((current) => {
            const next = new Set(current)
            if (!next.delete(repoId)) {
              next.add(repoId)
            }
            return next
          })
        }
        sort={sort}
        onSortChange={setSort}
      />
      <RailPageBody className="flex-row">
        <RailPageScroll className="scrollbar-sleek min-h-0 min-w-0 flex-1 overflow-y-auto">
          <div className="flex flex-col gap-6 px-(--rail-page-gutter) py-6">
            <PullRequestListState
              sources={sources}
              empty={visible.length === 0}
              onRetry={lists.refresh}
            />
            {tab === 'issues' ? (
              visible.length > 0 ? (
                <IssueGrid items={visible} now={now} />
              ) : null
            ) : (
              <PullRequestGroups
                groups={groups}
                sessions={sessions}
                selectedKey={selected ? pullRequestKey(selected) : null}
                now={now}
                onSelect={(item) => setSelectedKey(pullRequestKey(item))}
              />
            )}
          </div>
        </RailPageScroll>
        {tab === 'prs' && selected ? (
          <aside
            aria-label={t('auto.components.pullRequests.preview', 'Pull request preview')}
            className="scrollbar-sleek hidden w-90 shrink-0 overflow-y-auto border-l border-border bg-muted/30 p-4 @min-[56rem]/rail-page:block"
          >
            <PullRequestPreview
              key={pullRequestKey(selected)}
              item={selected}
              session={sessions.get(pullRequestKey(selected))}
              now={now}
            />
          </aside>
        ) : null}
      </RailPageBody>
    </RailPage>
  )
}
