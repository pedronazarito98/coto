import { useEffect, useState } from 'react'
import type { GitHubWorkItem } from '../../../../shared/github/work-items/work-item-types'
import type { Repo } from '../../../../shared/repository/repo-types'
import { useAppStore } from '@/store'
import { useHomeGitHubRepoArgs } from './use-home-github-repo-args'

const MY_OPEN_PRS_QUERY = 'is:pr is:open author:@me'
const PR_LIMIT = 8

export type HomePullRequests =
  | { status: 'loading' }
  | { status: 'failed' }
  /** partial: some repos failed, so an empty list is not proof of no PRs. */
  | { status: 'loaded'; items: GitHubWorkItem[]; partial: boolean }

/** The user's open PRs across git repos. */
export function useHomePullRequests(gitRepos: readonly Repo[]): {
  result: HomePullRequests
  retry: () => void
} {
  const fetchWorkItemsAcrossRepos = useAppStore((s) => s.fetchWorkItemsAcrossRepos)
  const [result, setResult] = useState<HomePullRequests>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  const repoArgs = useHomeGitHubRepoArgs(gitRepos)

  useEffect(() => {
    let stale = false
    setResult({ status: 'loading' })
    void fetchWorkItemsAcrossRepos(repoArgs, PR_LIMIT, PR_LIMIT, MY_OPEN_PRS_QUERY, {
      noCache: attempt > 0
    })
      .then((response) => {
        if (stale) {
          return
        }
        if (!response || (response.items.length === 0 && response.failedCount > 0)) {
          setResult({ status: 'failed' })
          return
        }
        setResult({
          status: 'loaded',
          items: response.items.filter((item) => item.type === 'pr'),
          partial: response.failedCount > 0
        })
      })
      .catch(() => {
        if (!stale) {
          setResult({ status: 'failed' })
        }
      })
    return () => {
      stale = true
    }
  }, [attempt, fetchWorkItemsAcrossRepos, repoArgs])

  return { result, retry: () => setAttempt((value) => value + 1) }
}
