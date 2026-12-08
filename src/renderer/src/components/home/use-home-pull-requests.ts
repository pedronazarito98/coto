import { useState } from 'react'
import type { Repo } from '../../../../shared/repository/repo-types'
import {
  useCrossRepoWorkItems,
  type CrossRepoWorkItems
} from '@/lib/work-items/github/use-cross-repo-work-items'
import { useHomeGitHubRepoArgs } from './use-home-github-repo-args'

const MY_OPEN_PRS_QUERY = 'is:pr is:open author:@me'
const PR_LIMIT = 8

export type HomePullRequests = CrossRepoWorkItems

/** The user's open PRs across git repos. */
export function useHomePullRequests(gitRepos: readonly Repo[]): {
  result: HomePullRequests
  retry: () => void
} {
  const [attempt, setAttempt] = useState(0)
  const repoArgs = useHomeGitHubRepoArgs(gitRepos)
  const result = useCrossRepoWorkItems(repoArgs, MY_OPEN_PRS_QUERY, PR_LIMIT, 'pr', attempt)
  return { result, retry: () => setAttempt((value) => value + 1) }
}
