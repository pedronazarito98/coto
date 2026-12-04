import { useAppStore } from '@/store/index'
import type { AppState } from '@/store/types'
import { findWorktreeById } from '@/store/github/refresh/worktree-refresh'
import { selectRepoByIdForActiveWorkspace } from '@/store/repos/active-workspace-repository'
import { resolveWorktreeBranchLabel } from '@/lib/workspace/display/worktree-default-display-name'
import { getTaskPageRepoSourceContext } from '@/lib/work-items/task-repo-source-context'
import { gitLabApiFor } from '@/runtime/repository-gitlab/gitlab-owner-api'
import { getProjectProviderIdentity } from '../../../../../../shared/project/host-setup/project-host-setup-projection'
import { getTaskEligibleRepos } from '../../../../../../shared/work-items/task-repo-selection'
import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { Worktree } from '../../../../../../shared/worktree/types'
import type { TaskSourceContext } from '../../../../../../shared/work-items/task-source-context'
import type { NativeChatWorkItemReference } from '../../../../../../shared/native-chat/input/composer/native-chat-work-item-reference'

/** Reads of a workspace repository's PRs and issues for the `#` list, through the store and
 *  runtime routes the PR panels and Cmd-J use. */

export type NativeChatWorkItemOption = NativeChatWorkItemReference & {
  /** Unique in the list: kind and number. */
  id: string
  /** The PR (or issue) this workspace's branch is linked to. */
  linked: boolean
}

export type Source = {
  provider: 'github' | 'gitlab'
  repo: Repo
  worktree: Worktree
  sourceContext: TaskSourceContext
}

const LIST_LIMIT = 30
const OTHER_FORGE_HOSTS = /bitbucket|azure|visualstudio\.com|gitea|codeberg|forgejo/i
// A source found to have no GitLab project behind its remote stays text for this session.
const noForgeSources = new Set<string>()

export function resolveSource(state: AppState, worktreeId: string): Source | null {
  const worktree = findWorktreeById(state, worktreeId)
  const repo = worktree ? selectRepoByIdForActiveWorkspace(state, worktree.repoId) : null
  // Folder workspaces and repos with no remote have nothing to reference.
  if (!worktree || !repo || getTaskEligibleRepos([repo]).length === 0) {
    return null
  }
  const provider = getProjectProviderIdentity(repo)?.provider === 'github' ? 'github' : 'gitlab'
  const host = repo.gitRemoteIdentity?.canonicalKey.split('/', 1)[0] ?? ''
  // Bitbucket, Azure DevOps and Gitea clients can't list or search yet; any other host may be GitLab.
  if (provider === 'gitlab' && OTHER_FORGE_HOSTS.test(host)) {
    return null
  }
  const sourceContext = getTaskPageRepoSourceContext(repo, provider)
  const source: Source | null = sourceContext ? { provider, repo, worktree, sourceContext } : null
  return source && !noForgeSources.has(sourceScope(source)) ? source : null
}

/** Which forge project answers, and from which host: local and remote twins share repo ids. */
export function sourceScope(source: Source): string {
  const { provider, repo, sourceContext } = source
  return [
    provider,
    repo.id,
    getRepoExecutionHostId(repo),
    sourceContext.hostId,
    sourceContext.projectId,
    sourceContext.projectHostSetupId ?? ''
  ].join('\0')
}

/** Read at the moment it is needed, so the caller subscribes only to the source's identity. */
export function resolveCurrentSource(worktreeId: string): Source | null {
  return resolveSource(useAppStore.getState(), worktreeId)
}

export function sourceIdentity(source: Source | null): string | null {
  if (!source) {
    return null
  }
  const { worktree } = source
  return [
    sourceScope(source),
    worktree.id,
    resolveWorktreeBranchLabel(worktree),
    worktree.linkedPR ?? '',
    worktree.linkedIssue ?? ''
  ].join('\0')
}

export function option(
  reference: NativeChatWorkItemReference,
  linked = false
): NativeChatWorkItemOption {
  return { ...reference, id: `${reference.kind}:${reference.number}`, linked }
}

export async function listGitHub(
  source: Source,
  query: string
): Promise<NativeChatWorkItemOption[]> {
  const { repo, sourceContext } = source
  const items = await useAppStore
    .getState()
    // Words search titles only; GitHub's default also matches bodies and comments.
    .fetchWorkItems(
      repo.id,
      repo.path,
      LIST_LIMIT,
      `is:open ${query}${query ? ' in:title' : ''}`.trim(),
      {
        sourceContext
      }
    )
  if (!items) {
    throw new Error('GitHub list did not settle.')
  }
  return items.map((item) => option({ kind: item.type === 'pr' ? 'pr' : 'issue', ...pick(item) }))
}

export async function readGitHubNumber(
  source: Source,
  number: number
): Promise<NativeChatWorkItemOption | null> {
  const { repo, sourceContext } = source
  const issue = await useAppStore
    .getState()
    .fetchIssue(repo.path, number, { repoId: repo.id, sourceContext })
  // The issues endpoint answers for pull requests too; only the link tells them apart.
  return issue
    ? option({ kind: /\/pull\/\d+/.test(issue.url) ? 'pr' : 'issue', ...pick(issue) })
    : null
}

export async function listGitLab(
  source: Source,
  query: string
): Promise<NativeChatWorkItemOption[]> {
  const { repo, sourceContext } = source
  const result = await gitLabApiFor({
    repoPath: repo.path,
    repoId: repo.id,
    sourceContext,
    repoOwnerExecutionHostId: getRepoExecutionHostId(repo)
  }).listWorkItems({
    repoPath: repo.path,
    repoId: repo.id,
    sourceContext,
    state: 'opened',
    page: 1,
    perPage: LIST_LIMIT,
    query
  })
  if (result.error && result.items.length === 0) {
    // No GitLab project behind the remote: some other forge, so `#` goes back to plain text.
    // Auth, network and rate-limit failures stay retryable.
    if (result.error.type === 'not_found') {
      noForgeSources.add(sourceScope(source))
      throw new NoForgeError(result.error.message)
    }
    throw new Error(result.error.message)
  }
  return result.items.map((item) =>
    option({ kind: item.type === 'mr' ? 'mr' : 'issue', ...pick(item) })
  )
}

/** `#123` by IID, issue and merge request alike: GitLab numbers them separately. */
export async function readGitLabNumber(
  source: Source,
  number: number
): Promise<NativeChatWorkItemOption[]> {
  const { repo, sourceContext } = source
  const api = gitLabApiFor({
    repoPath: repo.path,
    repoId: repo.id,
    sourceContext,
    repoOwnerExecutionHostId: getRepoExecutionHostId(repo)
  })
  const read = await Promise.all(
    (['mr', 'issue'] as const).map((type) =>
      api
        .workItemDetails({ repoPath: repo.path, repoId: repo.id, sourceContext, iid: number, type })
        .then((details) => (details ? option({ kind: type, ...pick(details.item) }) : null))
        .catch(() => null)
    )
  )
  return read.filter((item): item is NativeChatWorkItemOption => item !== null)
}

export class NoForgeError extends Error {}

/** The workspace's linked PR and issue, read by number when the first page doesn't hold them. */
export async function withLinkedItems(
  source: Source,
  items: NativeChatWorkItemOption[]
): Promise<NativeChatWorkItemOption[]> {
  const { linkedPR, linkedIssue } = source.worktree
  const missing = [linkedPR, linkedIssue].filter(
    (number): number is number =>
      typeof number === 'number' && !items.some((item) => item.number === number)
  )
  if (source.provider !== 'github' || missing.length === 0) {
    return items
  }
  const read = await Promise.all(
    missing.map((number) => readGitHubNumber(source, number).catch(() => null))
  )
  return [...items, ...read.filter((item): item is NativeChatWorkItemOption => item !== null)]
}

export function pick(item: { number: number; title: string; url: string }) {
  return { number: item.number, title: item.title, url: item.url }
}

export function mergeOptions(
  ...lists: readonly (readonly NativeChatWorkItemOption[])[]
): NativeChatWorkItemOption[] {
  const seen = new Map<string, NativeChatWorkItemOption>()
  for (const item of lists.flat()) {
    const known = seen.get(item.id)
    if (!known || (item.linked && !known.linked)) {
      seen.set(item.id, known ? { ...known, linked: true } : item)
    }
  }
  return [...seen.values()]
}
