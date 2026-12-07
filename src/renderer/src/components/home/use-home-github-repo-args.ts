import { useMemo } from 'react'
import type { Repo } from '../../../../shared/repository/repo-types'
import { parseExecutionHostId } from '../../../../shared/execution-host/execution-host'
import { useRuntimeStatusByEnvironmentId } from '@/store/slices/runtime-status/views/use-runtime-status-view'
import { isRuntimeHostKnownUnreachable } from '@/runtime/hosts/connections/runtime-host-connection-state'
import type { GitHubWorkItemRepoArg } from '@/store/github/github-slice-contract'
import { getTaskPageGitHubRepoArgs } from '../task-page/task-page-source-context'

/** GitHub repo args for Home's reads; runtime hosts already known unreachable answer as failures without dialling, like the Tasks page. */
export function useHomeGitHubRepoArgs(gitRepos: readonly Repo[]): GitHubWorkItemRepoArg[] {
  const runtimeStatusByEnvironmentId = useRuntimeStatusByEnvironmentId()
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

  return repoArgs
}
