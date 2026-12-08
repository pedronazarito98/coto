import { useMemo, useState } from 'react'
import { isFolderRepo } from '../../../../shared/repository/repo-kind'
import type { Repo } from '../../../../shared/repository/repo-types'
import { useAppStore } from '@/store'
import { useNow } from '@/lib/window-activity/use-now'
import {
  useCrossRepoWorkItems,
  type CrossRepoWorkItems
} from '@/lib/work-items/github/use-cross-repo-work-items'
import { useHomeGitHubRepoArgs } from '../home/use-home-github-repo-args'
import { weekStartDate } from './pull-request-grouping'

const LIMIT = 40

export type PullRequestLists = {
  gitRepos: Repo[]
  mine: CrossRepoWorkItems
  reviewRequested: CrossRepoWorkItems
  team: CrossRepoWorkItems
  merged: CrossRepoWorkItems
  issues: CrossRepoWorkItems
  /** When the oldest list on screen was read; null until every list has loaded once. */
  loadedAt: number | null
  refreshing: boolean
  refresh: () => void
}

/** The GitHub reads behind the Pull requests page, across every git repo. */
export function usePullRequestLists(): PullRequestLists {
  const repos = useAppStore((s) => s.repos)
  const gitRepos = useMemo(() => repos.filter((repo) => !isFolderRepo(repo)), [repos])
  const repoArgs = useHomeGitHubRepoArgs(gitRepos)
  const [attempt, setAttempt] = useState(0)
  const [refreshStartedAt, setRefreshStartedAt] = useState<number | null>(null)
  // Hourly is enough: the date only moves on Monday.
  const weekStart = weekStartDate(useNow(3_600_000))

  const mine = useCrossRepoWorkItems(repoArgs, 'is:pr is:open author:@me', LIMIT, 'pr', attempt)
  const reviewRequested = useCrossRepoWorkItems(
    repoArgs,
    'is:pr is:open review-requested:@me',
    LIMIT,
    'pr',
    attempt
  )
  const team = useCrossRepoWorkItems(repoArgs, 'is:pr is:open -author:@me', LIMIT, 'pr', attempt)
  const merged = useCrossRepoWorkItems(
    repoArgs,
    `is:pr is:merged merged:>=${weekStart}`,
    LIMIT,
    'pr',
    attempt
  )
  const issues = useCrossRepoWorkItems(
    repoArgs,
    'is:issue is:open assignee:@me',
    LIMIT,
    'issue',
    attempt
  )

  const all = [mine, reviewRequested, team, merged, issues]
  const loadedTimes = all.flatMap((list) => (list.status === 'loaded' ? [list.loadedAt] : []))
  const settled = all.every((list) => list.status !== 'loading')
  const refreshing =
    refreshStartedAt !== null &&
    all.some(
      (list) =>
        list.status === 'loading' || (list.status === 'loaded' && list.loadedAt < refreshStartedAt)
    )

  return {
    gitRepos,
    mine,
    reviewRequested,
    team,
    merged,
    issues,
    loadedAt: settled && loadedTimes.length > 0 ? Math.min(...loadedTimes) : null,
    refreshing,
    refresh: () => {
      setRefreshStartedAt(Date.now())
      setAttempt((value) => value + 1)
    }
  }
}
