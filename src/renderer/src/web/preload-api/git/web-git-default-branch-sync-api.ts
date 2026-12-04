import type { PreloadApi } from '../../../../../preload/api-types'
import { callRuntimeResult } from '../../runtime/client/web-runtime-calls'
import { toRuntimeWorktreeSelector } from '../../../runtime/rpc/targets/runtime-worktree-selector'
import { resolveRuntimeWorktreeByPath } from '../workspaces/web-runtime-worktree-catalog'

export function createWebGitDefaultBranchSyncApi(): Pick<
  PreloadApi['git'],
  'syncFork' | 'autoPullDefaultBranch'
> {
  return {
    syncFork: async ({ worktreePath, expectedUpstream }) => {
      const worktree = await resolveRuntimeWorktreeByPath(worktreePath)
      return callRuntimeResult(
        'git.forkSync',
        { worktree: toRuntimeWorktreeSelector(worktree.id), expectedUpstream },
        60_000
      )
    },
    autoPullDefaultBranch: async ({ worktreePath, fetch, blockedBy }) => {
      const worktree = await resolveRuntimeWorktreeByPath(worktreePath)
      return callRuntimeResult(
        'git.autoPullDefaultBranch',
        {
          worktree: toRuntimeWorktreeSelector(worktree.id),
          fetch,
          ...(blockedBy ? { blockedBy } : {})
        },
        90_000
      )
    }
  }
}
