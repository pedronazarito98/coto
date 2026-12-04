import type { AppState } from '../types'
import type { Repo } from '../../../../shared/repository/repo-types'
import {
  isDefaultBranchAutoPullEnabled,
  type DefaultBranchAutoPullResult
} from '../../../../shared/git/remotes/default-branch-auto-pull'
import { getRepoExecutionHostId } from '../../../../shared/execution-host/execution-host'
import { getRepoMainWorktreeId } from '../../../../shared/worktree/id'
import { ipcOrRuntimeTargetForHostId } from '../../runtime/rpc/targets/runtime-client-target'
import { autoPullRuntimeGitDefaultBranch } from '../../runtime/source-control/git/runtime-git-sync-client'
import { recordDefaultBranchAutoPullResult } from './default-branch-auto-pull-results'

// Why: rides the catalog refresh, not a poller; the cooldown keeps it to one network fetch per repo per window.
const AUTO_PULL_COOLDOWN_MS = 10 * 60 * 1000
const MAX_TRACKED_REPOS = 512
const DEFAULT_BRANCH_GUESSES = new Set(['main', 'master', 'trunk', 'develop'])

const lastAttemptAt = new Map<string, number>()
const inFlight = new Set<string>()

function repoKey(repo: Repo): string {
  return `${getRepoExecutionHostId(repo)}:${repo.id}:${repo.path}`
}

function shortBranch(ref: string | undefined): string | undefined {
  return ref?.startsWith('refs/heads/') ? ref.slice('refs/heads/'.length) : ref || undefined
}

/** The main checkout, plus linked worktrees that plausibly hold the default branch; main re-verifies. */
function candidateCheckouts(state: AppState, repo: Repo): { id: string; path: string }[] {
  const mainId = getRepoMainWorktreeId(repo)
  const candidates = new Map([[mainId, { id: mainId, path: repo.path }]])
  const baseBranch = repo.worktreeBaseRef?.split('/').slice(1).join('/')
  for (const worktree of state.worktreesByRepo[repo.id] ?? []) {
    const branch = shortBranch(worktree.branch)
    if (branch && (DEFAULT_BRANCH_GUESSES.has(branch) || branch === baseBranch)) {
      candidates.set(worktree.id, { id: worktree.id, path: worktree.path })
    }
  }
  return [...candidates.values()]
}

async function isAgentActive(state: AppState, worktreeId: string): Promise<boolean> {
  // Lazy: the activity selector imports the store root, which imports this module.
  const { selectWorktreeActivityStatus } =
    await import('../../components/sidebar/workspace-card/activity/use-worktree-activity-status')
  const status = selectWorktreeActivityStatus(state, worktreeId)
  return status === 'working' || status === 'permission'
}

/**
 * Fast-forward default-branch checkouts of repos that opted in.
 * `fetch: false` follows a fetch the user just ran, so it skips the cooldown and the network.
 */
export function scheduleDefaultBranchAutoPull(
  getState: () => AppState,
  repos: readonly Repo[],
  options: { fetch: boolean }
): void {
  const now = Date.now()
  const state = getState()
  for (const repo of repos) {
    if (!isDefaultBranchAutoPullEnabled(repo, state.settings?.autoPullDefaultBranch)) {
      continue
    }
    const key = repoKey(repo)
    const last = lastAttemptAt.get(key)
    if (inFlight.has(key) || (options.fetch && last && now - last < AUTO_PULL_COOLDOWN_MS)) {
      continue
    }
    const target = ipcOrRuntimeTargetForHostId(getRepoExecutionHostId(repo))
    if (!target) {
      continue
    }
    inFlight.add(key)
    lastAttemptAt.delete(key)
    lastAttemptAt.set(key, now)
    if (lastAttemptAt.size > MAX_TRACKED_REPOS) {
      const oldest = lastAttemptAt.keys().next()
      if (!oldest.done) {
        lastAttemptAt.delete(oldest.value)
      }
    }
    void runForRepo(getState, repo, target, options.fetch).finally(() => inFlight.delete(key))
  }
}

async function runForRepo(
  getState: () => AppState,
  repo: Repo,
  target: NonNullable<ReturnType<typeof ipcOrRuntimeTargetForHostId>>,
  fetch: boolean
): Promise<void> {
  let fetched = !fetch
  for (const checkout of candidateCheckouts(getState(), repo)) {
    let result: DefaultBranchAutoPullResult
    // Checked right before each call: an agent may have started since scheduling.
    if (await isAgentActive(getState(), checkout.id)) {
      result = { status: 'skipped', reason: 'agent_running' }
    } else {
      try {
        result = await autoPullRuntimeGitDefaultBranch(
          {
            target,
            worktreeId: checkout.id,
            worktreePath: checkout.path,
            connectionId: repo.connectionId ?? undefined
          },
          // One network fetch per repo: later checkouts share its remote-tracking refs.
          { fetch: !fetched }
        )
      } catch (error) {
        result = {
          status: 'failed',
          message: error instanceof Error ? error.message : String(error)
        }
      }
    }
    if (result.status === 'pulled' || result.status === 'up_to_date') {
      fetched = true
    }
    // A non-default checkout is not news; only report on the one that holds the default branch.
    if (
      result.status === 'skipped' &&
      (result.reason === 'not_default_branch' || result.reason === 'not_git_repo')
    ) {
      continue
    }
    recordDefaultBranchAutoPullResult(repo.id, checkout.path, result)
    if (result.status === 'pulled' || result.status === 'failed') {
      console.info(`[auto-pull] ${repo.displayName} (${checkout.path}):`, result)
    }
  }
}
