import { useEffect, useMemo, useState } from 'react'
import type { GitHubWorkItem } from '../../../../shared/github/work-items/work-item-types'
import type { Repo } from '../../../../shared/repository/repo-types'
import { parseExecutionHostId } from '../../../../shared/execution-host/execution-host'
import { useAppStore } from '@/store'
import { useRuntimeStatusByEnvironmentId } from '@/store/slices/runtime-status/views/use-runtime-status-view'
import { isRuntimeHostKnownUnreachable } from '@/runtime/hosts/connections/runtime-host-connection-state'
import { getTaskPageGitHubRepoArgs } from '../task-page/task-page-source-context'

const MY_OPEN_PRS_QUERY = 'is:pr is:open author:@me'
const PR_LIMIT = 8

export type HomePullRequests =
  | { status: 'loading' }
  | { status: 'failed' }
  /** partial: some repos failed, so an empty list is not proof of no PRs. */
  | { status: 'loaded'; items: GitHubWorkItem[]; partial: boolean }

/** The user's open PRs across git repos, skipping runtime hosts already known unreachable like the Tasks page does. */
export function useHomePullRequests(gitRepos: readonly Repo[]): {
  result: HomePullRequests
  retry: () => void
} {
  const fetchWorkItemsAcrossRepos = useAppStore((s) => s.fetchWorkItemsAcrossRepos)
  const runtimeStatusByEnvironmentId = useRuntimeStatusByEnvironmentId()
  const [result, setResult] = useState<HomePullRequests>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  const unreachableKey = getTaskPageGitHubRepoArgs(gitRepos, new Set())
    .flatMap(({ sourceContext }) => {
      const host = sourceContext ? parseExecutionHostId(sourceContext.hostId) : null
      return sourceContext &&
        host?.kind === 'runtime' &&
        isRuntimeHostKnownUnreachable(
          runtimeStatusByEnvironmentId.get(host.environmentId)?.snapshot
        )
        ? [sourceContext.hostId]
        : []
    })
    .sort()
    .join('|')
  const repoArgs = useMemo(() => {
    const unreachable = new Set<string>(unreachableKey ? unreachableKey.split('|') : [])
    return getTaskPageGitHubRepoArgs(gitRepos, new Set()).map((args) => ({
      ...args,
      hostUnreachable: Boolean(args.sourceContext && unreachable.has(args.sourceContext.hostId))
    }))
  }, [gitRepos, unreachableKey])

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
