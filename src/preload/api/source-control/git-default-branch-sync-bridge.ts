import { ipcRenderer } from 'electron'
import type {
  DefaultBranchAutoPullClientBlocker,
  DefaultBranchAutoPullResult
} from '../../../shared/git/remotes/default-branch-auto-pull'
import type {
  GitForkSyncExpectedUpstream,
  GitForkSyncResult
} from '../../../shared/git/remotes/git-fork-sync'

export const gitDefaultBranchSyncApi = {
  syncFork: (args: {
    worktreePath: string
    connectionId?: string
    expectedUpstream: GitForkSyncExpectedUpstream
  }): Promise<GitForkSyncResult> => ipcRenderer.invoke('git:syncFork', args),
  autoPullDefaultBranch: (args: {
    worktreePath: string
    connectionId?: string
    fetch: boolean
    blockedBy?: DefaultBranchAutoPullClientBlocker
  }): Promise<DefaultBranchAutoPullResult> => ipcRenderer.invoke('git:autoPullDefaultBranch', args)
}
