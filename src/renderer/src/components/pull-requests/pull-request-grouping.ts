import type { GitHubWorkItem } from '../../../../shared/github/work-items/work-item-types'

export type PullRequestFilter = 'needs-you' | 'mine' | 'team' | 'merged'
export type PullRequestGroupId = 'needs-you' | 'agents' | 'ready' | 'open' | 'merged'
export type PullRequestSort = 'updated' | 'created'

export type PullRequestGroup = { id: PullRequestGroupId; items: GitHubWorkItem[] }

/** Monday 00:00 of the week holding `now`, as the date GitHub's `merged:>=` takes. */
export function weekStartDate(now: number): string {
  const date = new Date(now)
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7))
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function pullRequestKey(item: Pick<GitHubWorkItem, 'repoId' | 'number'>): string {
  return `${item.repoId}#${item.number}`
}

/** Mine with a failing check or requested changes, or someone asked me to review. */
export function pullRequestNeedsYou(
  item: GitHubWorkItem,
  reviewRequested: ReadonlySet<string>
): boolean {
  if (reviewRequested.has(pullRequestKey(item))) {
    return true
  }
  return (
    item.state !== 'draft' &&
    (item.checksSummary?.state === 'failure' || item.reviewDecision === 'CHANGES_REQUESTED')
  )
}

export function pullRequestReadyToMerge(item: GitHubWorkItem): boolean {
  const checks = item.checksSummary?.state
  return (
    item.state === 'open' &&
    item.reviewDecision === 'APPROVED' &&
    checks !== 'failure' &&
    checks !== 'pending'
  )
}

/** Each PR lands in the first group it fits: needs you, agent working, ready to merge, then the rest. */
export function groupPullRequests(
  items: readonly GitHubWorkItem[],
  args: {
    merged: boolean
    reviewRequested: ReadonlySet<string>
    agentWorking: (item: GitHubWorkItem) => boolean
  }
): PullRequestGroup[] {
  if (args.merged) {
    return [{ id: 'merged', items: [...items] }]
  }
  const groups: Record<Exclude<PullRequestGroupId, 'merged'>, GitHubWorkItem[]> = {
    'needs-you': [],
    agents: [],
    ready: [],
    open: []
  }
  for (const item of items) {
    if (pullRequestNeedsYou(item, args.reviewRequested)) {
      groups['needs-you'].push(item)
    } else if (args.agentWorking(item)) {
      groups.agents.push(item)
    } else if (pullRequestReadyToMerge(item)) {
      groups.ready.push(item)
    } else {
      groups.open.push(item)
    }
  }
  return (['needs-you', 'agents', 'ready', 'open'] as const)
    .map((id) => ({ id, items: groups[id] }))
    .filter((group) => group.items.length > 0)
}

/** Title, branch, label, repo or number, case-insensitive. */
export function matchesPullRequestSearch(item: GitHubWorkItem, query: string): boolean {
  const needle = query.trim().toLowerCase().replace(/^#/, '')
  if (!needle) {
    return true
  }
  return [
    item.title,
    item.branchName ?? '',
    item.prRepo?.repo ?? '',
    String(item.number),
    ...item.labels
  ].some((field) => field.toLowerCase().includes(needle))
}

export function sortPullRequests(
  items: readonly GitHubWorkItem[],
  sort: PullRequestSort
): GitHubWorkItem[] {
  const time = (item: GitHubWorkItem): number =>
    Date.parse(sort === 'created' ? (item.createdAt ?? item.updatedAt) : item.updatedAt) || 0
  return [...items].sort((a, b) => time(b) - time(a))
}

/** Union of lists, first occurrence wins. */
export function mergePullRequestLists(
  ...lists: readonly (readonly GitHubWorkItem[])[]
): GitHubWorkItem[] {
  const seen = new Set<string>()
  const merged: GitHubWorkItem[] = []
  for (const item of lists.flat()) {
    const key = pullRequestKey(item)
    if (!seen.has(key)) {
      seen.add(key)
      merged.push(item)
    }
  }
  return merged
}
