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
  | 'unsaved_editor_changes'
  | 'ignored_files_in_the_way'
  | 'unsupported_host'

export type DefaultBranchAutoPullResult =
  | { status: 'pulled'; branch: string; upstream: string; commits: number }
  | { status: 'up_to_date'; branch: string; upstream: string }
  | { status: 'skipped'; reason: DefaultBranchAutoPullSkipReason; branch?: string }
  | { status: 'failed'; message: string }

/** Client-side state that blocks a pull; reported only if the checkout is otherwise eligible. */
export type DefaultBranchAutoPullClientBlocker = 'agent_running' | 'unsaved_editor_changes'

export function isDefaultBranchAutoPullClientBlocker(
  value: unknown
): value is DefaultBranchAutoPullClientBlocker {
  return value === 'agent_running' || value === 'unsaved_editor_changes'
}

export type DefaultBranchAutoPullRequest = {
  /** Fetch the upstream remote first; false when the caller just fetched. */
  fetch: boolean
  blockedBy?: DefaultBranchAutoPullClientBlocker
}

/** Git's refusal to overwrite untracked or ignored files (e.g. a local `.env` upstream now tracks). */
export function isOverwriteRefusal(message: string): boolean {
  return /would be overwritten by (?:merge|checkout)/.test(message)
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
