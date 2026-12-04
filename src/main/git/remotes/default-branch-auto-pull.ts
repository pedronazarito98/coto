import {
  defaultBranchNameFromBaseRef,
  isOverwriteRefusal,
  type DefaultBranchAutoPullRequest,
  type DefaultBranchAutoPullResult
} from '../../../shared/git/remotes/default-branch-auto-pull'
import { readDefaultBaseRefViaExec } from '../../../shared/git/refs/git-default-base-ref'
import { parseGitRevListAheadBehindCounts } from '../../../shared/git/refs/git-rev-list-output'
import { ownerFastForwardArgs } from '../../../shared/worktree/base-refs/local-base-branch-fast-forward'
import { windowsLongPathGitArgs } from '../../../shared/git/compatibility/windows-long-path-git-args'
import { runWithGitWorktreeOperationLock } from '../../../shared/git/worktrees/git-worktree-operation-lock'
import {
  type GitRuntimeOptions,
  gitOptionsForWorktree
} from '../command-runner/git-runtime-options'
import { gitExecFileAsync } from '../command-runner/git-exec-file'
import { trackGitOperationWriters } from '../command-runner/git-writer-lifetime'
import { runWithGitReadCacheInvalidation } from '../source-control/git-read-cache-invalidation'
import { detectConflictOperation } from '../source-control/mutations/git-conflict-operation'
import {
  postponeRepoRefMaintenance,
  withRepoRefMaintenancePaused
} from '../refs/maintenance/local-repo-ref-maintenance'

const AUTO_PULL_FETCH_TIMEOUT_MS = 60_000

type Checkout = { branch: string; upstream: string; remote: string }

/** Fast-forward a clean default-branch checkout from its upstream; anything else is left untouched. Never rejects. */
export async function autoPullDefaultBranch(
  worktreePath: string,
  request: DefaultBranchAutoPullRequest,
  options: GitRuntimeOptions = {}
): Promise<DefaultBranchAutoPullResult> {
  const git = async (args: string[]): Promise<string> =>
    (await gitExecFileAsync(args, gitOptionsForWorktree(worktreePath, options))).stdout
  try {
    const eligible = await readEligibleCheckout(worktreePath, git, options)
    if ('status' in eligible) {
      return eligible
    }
    const { branch, upstream, remote } = eligible
    if (request.blockedBy) {
      return { status: 'skipped', reason: request.blockedBy, branch }
    }
    if (request.fetch && remote !== '.') {
      await gitExecFileAsync(['fetch', remote], {
        ...gitOptionsForWorktree(worktreePath, options),
        timeout: AUTO_PULL_FETCH_TIMEOUT_MS
      })
    }
    const counts = parseGitRevListAheadBehindCounts(
      await git(['rev-list', '--left-right', '--count', 'HEAD...@{upstream}'])
    )
    if (counts.status !== 'ok') {
      return { status: 'failed', message: 'Could not compare with upstream' }
    }
    if (counts.ahead > 0) {
      return { status: 'skipped', reason: 'local_commits', branch }
    }
    if (counts.behind === 0) {
      return { status: 'up_to_date', branch, upstream }
    }
    const targetOid = (await git(['rev-parse', '--verify', '@{upstream}^{commit}'])).trim()
    // Why: the fetch may have overlapped user edits or a checkout; recheck right before writing.
    const recheck = await readEligibleCheckout(worktreePath, git, options)
    if ('status' in recheck) {
      return recheck
    }
    if (recheck.branch !== branch) {
      return { status: 'skipped', reason: 'not_default_branch', branch: recheck.branch }
    }
    // Why: `-c branch.<name>.mergeOptions=` splits at the first `=`, so such a name cannot be pinned.
    if (branch.includes('=')) {
      return { status: 'failed', message: 'Branch name cannot be fast-forwarded safely' }
    }
    try {
      await fastForwardCheckout(worktreePath, branch, targetOid, options)
    } catch (error) {
      // --no-overwrite-ignore makes Git refuse rather than clobber a local ignored file.
      if (isOverwriteRefusal(errorMessage(error))) {
        return { status: 'skipped', reason: 'ignored_files_in_the_way', branch }
      }
      throw error
    }
    return { status: 'pulled', branch, upstream, commits: counts.behind }
  } catch (error) {
    return { status: 'failed', message: errorMessage(error) }
  }
}

async function readEligibleCheckout(
  worktreePath: string,
  git: (args: string[]) => Promise<string>,
  options: GitRuntimeOptions
): Promise<Checkout | Extract<DefaultBranchAutoPullResult, { status: 'skipped' }>> {
  try {
    if ((await git(['rev-parse', '--is-inside-work-tree'])).trim() !== 'true') {
      return { status: 'skipped', reason: 'not_git_repo' }
    }
  } catch {
    return { status: 'skipped', reason: 'not_git_repo' }
  }
  const headRef = (await git(['symbolic-ref', '-q', 'HEAD']).catch(() => '')).trim()
  if (!headRef.startsWith('refs/heads/')) {
    return { status: 'skipped', reason: 'detached_head' }
  }
  const branch = headRef.slice('refs/heads/'.length)
  const remotes = (await git(['remote']).catch(() => '')).split(/\r?\n/).filter(Boolean)
  const defaultBaseRef = await readDefaultBaseRefViaExec((args) =>
    git(args).then((stdout) => ({ stdout }))
  ).catch(() => null)
  if (!defaultBaseRef) {
    return { status: 'skipped', reason: 'no_default_branch', branch }
  }
  if (defaultBranchNameFromBaseRef(defaultBaseRef, remotes) !== branch) {
    return { status: 'skipped', reason: 'not_default_branch', branch }
  }
  const upstream = (
    await git(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}']).catch(() => '')
  ).trim()
  const remote = (await git(['config', '--get', `branch.${branch}.remote`]).catch(() => '')).trim()
  if (!upstream || !remote) {
    return { status: 'skipped', reason: 'no_upstream', branch }
  }
  if ((await detectConflictOperation(worktreePath, options)) !== 'unknown') {
    return { status: 'skipped', reason: 'operation_in_progress', branch }
  }
  // Untracked files count too: a fast-forward could add a file with the same path.
  const status = await git([
    '--no-optional-locks',
    'status',
    '--porcelain',
    '--untracked-files=all'
  ])
  if (status.trim().length > 0) {
    return { status: 'skipped', reason: 'uncommitted_changes', branch }
  }
  return { branch, upstream, remote }
}

async function fastForwardCheckout(
  worktreePath: string,
  branch: string,
  targetOid: string,
  options: GitRuntimeOptions
): Promise<void> {
  postponeRepoRefMaintenance()
  const lifetime = trackGitOperationWriters(options)
  await withRepoRefMaintenancePaused(
    'git-fast-forward',
    () =>
      runWithGitWorktreeOperationLock(
        worktreePath,
        options.signal,
        () =>
          runWithGitReadCacheInvalidation(() =>
            gitExecFileAsync(
              [...windowsLongPathGitArgs(worktreePath), ...ownerFastForwardArgs(branch, targetOid)],
              gitOptionsForWorktree(worktreePath, lifetime.options)
            )
          ),
        lifetime.waitForWriters
      ),
    lifetime.waitForWriters
  )
}

function errorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'stderr' in error && typeof error.stderr === 'string') {
    return `${error instanceof Error ? error.message : ''}\n${error.stderr}`.trim()
  }
  return error instanceof Error ? error.message : String(error)
}
