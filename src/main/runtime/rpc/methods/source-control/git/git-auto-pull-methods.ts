import { defineMethod } from '../../../core'
import { GitAutoPullDefaultBranch } from '../../../../../../shared/rpc-contract/source-control/git-params'

export const GIT_AUTO_PULL_METHODS = [
  defineMethod({
    name: 'git.autoPullDefaultBranch',
    permission: 'workspace',
    share: 'not-shared',
    params: GitAutoPullDefaultBranch,
    handler: async (params, { runtime }) =>
      runtime.autoPullRuntimeGitDefaultBranch(params.worktree, {
        fetch: params.fetch,
        ...(params.blockedBy ? { blockedBy: params.blockedBy } : {})
      })
  })
] as const
