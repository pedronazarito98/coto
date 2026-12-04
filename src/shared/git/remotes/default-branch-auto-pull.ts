import type { Repo } from '../../repository/repo-types'

export type DefaultBranchAutoPullSkipReason =
  | 'not_git_repo'
  | 'detached_head'
  | 'no_default_branch'
  | 'not_default_branch'
  | 'no_upstream'
  | 'operation_in_progress'
  | 'uncommitted_changes'
  | 'local_commits'
  | 'agent_running'

export type DefaultBranchAutoPullResult =
  | { status: 'pulled'; branch: string; upstream: string; commits: number }
  | { status: 'up_to_date'; branch: string; upstream: string }
  | { status: 'skipped'; reason: DefaultBranchAutoPullSkipReason; branch?: string }
  | { status: 'failed'; message: string }

export type DefaultBranchAutoPullRequest = {
  /** Fetch the upstream remote first; false when the caller just fetched. */
  fetch: boolean
}

/** Repo override wins; absent inherits the global default. Folder workspaces never auto-pull. */
export function isDefaultBranchAutoPullEnabled(
  repo: Pick<Repo, 'kind' | 'autoPullDefaultBranch'>,
  globalDefault: boolean | undefined
): boolean {
  if (repo.kind === 'folder') {
    return false
  }
  return repo.autoPullDefaultBranch ?? globalDefault === true
}

/** Branch part of a default base ref such as `origin/main`; a bare name is already the branch. */
export function defaultBranchNameFromBaseRef(baseRef: string, remotes: readonly string[]): string {
  const remote = [...remotes]
    .sort((a, b) => b.length - a.length)
    .find((name) => baseRef.startsWith(`${name}/`))
  return remote ? baseRef.slice(remote.length + 1) : baseRef
}
