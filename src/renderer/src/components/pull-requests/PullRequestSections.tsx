import type { DashboardCard } from '../../../../shared/agent-status/presentation/dashboard-snapshot'
import type { GitHubWorkItem } from '../../../../shared/github/work-items/work-item-types'
import type { CrossRepoWorkItems } from '@/lib/work-items/github/use-cross-repo-work-items'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { HomeEmptyNote, HomeSection } from '../home/home-card'
import { PullRequestCard } from './PullRequestCard'
import { PullRequestIssueCard } from './PullRequestIssueCard'
import {
  pullRequestKey,
  type PullRequestGroup,
  type PullRequestGroupId
} from './pull-request-grouping'

const CARD_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-3'

function groupTitle(id: PullRequestGroupId, t: Translate): string {
  switch (id) {
    case 'needs-you':
      return t('auto.components.pullRequests.group.needsYou', 'Needs you')
    case 'agents':
      return t('auto.components.pullRequests.group.agents', 'Agents working')
    case 'ready':
      return t('auto.components.pullRequests.group.ready', 'Ready to merge')
    case 'open':
      return t('auto.components.pullRequests.group.open', 'Open')
    case 'merged':
      return t('auto.components.pullRequests.group.merged', 'Merged this week')
  }
}

/** Loading, failure and partial states shared by both tabs; null when the lists can render. */
export function PullRequestListState({
  sources,
  empty,
  onRetry
}: {
  sources: CrossRepoWorkItems[]
  empty: boolean
  onRetry: () => void
}): React.JSX.Element | null {
  const t = useTranslate()
  if (sources.some((source) => source.status === 'loading') && empty) {
    return <LoadingSpinner className="size-4" />
  }
  if (sources.every((source) => source.status === 'failed')) {
    return (
      <HomeEmptyNote
        action={
          <Button variant="outline" size="toolbar" onClick={onRetry}>
            {t('auto.components.home.retry', 'Retry')}
          </Button>
        }
      >
        {t('auto.components.pullRequests.failed', 'Couldn’t reach GitHub.')}
      </HomeEmptyNote>
    )
  }
  const partial = sources.some(
    (source) => source.status === 'failed' || (source.status === 'loaded' && source.partial)
  )
  if (empty) {
    return (
      <HomeEmptyNote>
        {partial
          ? t(
              'auto.components.pullRequests.emptyPartial',
              'Nothing here. Some repositories didn’t respond.'
            )
          : t('auto.components.pullRequests.empty', 'Nothing here.')}
      </HomeEmptyNote>
    )
  }
  return partial ? (
    <p className="text-xs text-muted-foreground">
      {t('auto.components.home.pullRequestsPartial', 'Some repositories didn’t respond.')}
    </p>
  ) : null
}

export function PullRequestGroups({
  groups,
  sessions,
  selectedKey,
  now,
  onSelect
}: {
  groups: PullRequestGroup[]
  sessions: ReadonlyMap<string, DashboardCard>
  selectedKey: string | null
  now: number
  onSelect: (item: GitHubWorkItem) => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <>
      {groups.map((group) => (
        <HomeSection key={group.id} title={groupTitle(group.id, t)} count={group.items.length}>
          <div className={CARD_GRID}>
            {group.items.map((item) => {
              const key = pullRequestKey(item)
              return (
                <PullRequestCard
                  key={key}
                  item={item}
                  session={sessions.get(key)}
                  selected={key === selectedKey}
                  now={now}
                  onSelect={() => onSelect(item)}
                />
              )
            })}
          </div>
        </HomeSection>
      ))}
    </>
  )
}

export function IssueGrid({
  items,
  now
}: {
  items: GitHubWorkItem[]
  now: number
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <HomeSection
      title={t('auto.components.pullRequests.assignedIssues', 'Assigned to you')}
      count={items.length}
    >
      <div className={CARD_GRID}>
        {items.map((item) => (
          <PullRequestIssueCard key={pullRequestKey(item)} item={item} now={now} />
        ))}
      </div>
    </HomeSection>
  )
}
