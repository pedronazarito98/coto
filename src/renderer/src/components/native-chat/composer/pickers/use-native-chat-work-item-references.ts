import { useEffect, useMemo, useRef, useState } from 'react'
import { useAppStore } from '@/store/index'
import type { AppState } from '@/store/types'
import { findWorktreeById } from '@/store/github/refresh/worktree-refresh'
import { selectRepoByIdForActiveWorkspace } from '@/store/repos/active-workspace-repository'
import { resolveWorktreeBranchLabel } from '@/lib/workspace/display/worktree-default-display-name'
import { getTaskPageRepoSourceContext } from '@/lib/work-items/task-repo-source-context'
import { gitLabApiFor } from '@/runtime/repository-gitlab/gitlab-owner-api'
import { findNativeChatTabOwnerWorktreeId } from '../../pane/ownership/native-chat-tab-owner'
import { getGitHubPRCacheKeyCandidates } from '../../../../../../shared/github/cache/github-cache-key'
import { getProjectProviderIdentity } from '../../../../../../shared/project/host-setup/project-host-setup-projection'
import { getTaskEligibleRepos } from '../../../../../../shared/work-items/task-repo-selection'
import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { Worktree } from '../../../../../../shared/worktree/types'
import type { TaskSourceContext } from '../../../../../../shared/work-items/task-source-context'
import {
  filterWorkItemReferences,
  type NativeChatWorkItemReference
} from '../../../../../../shared/native-chat/input/composer/native-chat-work-item-reference'

export type NativeChatWorkItemOption = NativeChatWorkItemReference & {
  /** Unique in the list: kind and number. */
  id: string
  /** The PR (or issue) this workspace's branch is linked to. */
  linked: boolean
}

export type NativeChatWorkItemReferences = {
  /** `unavailable`: no forge whose PRs and issues Coto can list here, so `#` stays text. */
  status: 'unavailable' | 'loading' | 'ready' | 'error'
  /** Pull or merge requests first, then issues; each group leads with what this branch links. */
  items: readonly NativeChatWorkItemOption[]
}

type Source = {
  provider: 'github' | 'gitlab'
  repo: Repo
  worktree: Worktree
  sourceContext: TaskSourceContext
}

const LIST_LIMIT = 30
const SEARCH_DEBOUNCE_MS = 250
const SHOWN_LIMIT = 20
const NO_ITEMS: readonly NativeChatWorkItemOption[] = []
const OTHER_FORGE_HOSTS = /bitbucket|azure|visualstudio\.com|gitea|codeberg|forgejo/i
// A host found to have no GitLab project behind its remote stays text for this session.
const noForgeRepos = new Set<string>()

function resolveSource(state: AppState, worktreeId: string): Source | null {
  const worktree = findWorktreeById(state, worktreeId)
  const repo = worktree ? selectRepoByIdForActiveWorkspace(state, worktree.repoId) : null
  // Folder workspaces and repos with no remote have nothing to reference.
  if (!worktree || !repo || getTaskEligibleRepos([repo]).length === 0) {
    return null
  }
  const provider = getProjectProviderIdentity(repo)?.provider === 'github' ? 'github' : 'gitlab'
  const host = repo.gitRemoteIdentity?.canonicalKey.split('/', 1)[0] ?? ''
  // Bitbucket, Azure DevOps and Gitea clients can't list or search yet; any other host may be GitLab.
  if (provider === 'gitlab' && (OTHER_FORGE_HOSTS.test(host) || noForgeRepos.has(repo.id))) {
    return null
  }
  const sourceContext = getTaskPageRepoSourceContext(repo, provider)
  return sourceContext ? { provider, repo, worktree, sourceContext } : null
}

function option(reference: NativeChatWorkItemReference, linked = false): NativeChatWorkItemOption {
  return { ...reference, id: `${reference.kind}:${reference.number}`, linked }
}

async function listGitHub(source: Source, query: string): Promise<NativeChatWorkItemOption[]> {
  const { repo, sourceContext } = source
  const items = await useAppStore
    .getState()
    .fetchWorkItems(repo.id, repo.path, LIST_LIMIT, `is:open ${query}`.trim(), { sourceContext })
  if (!items) {
    throw new Error('GitHub list did not settle.')
  }
  return items.map((item) => option({ kind: item.type === 'pr' ? 'pr' : 'issue', ...pick(item) }))
}

async function readGitHubNumber(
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

async function listGitLab(source: Source, query: string): Promise<NativeChatWorkItemOption[]> {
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
  // A remote GitLab can't answer for is some other forge, so `#` goes back to plain text.
  if (result.error && result.items.length === 0) {
    noForgeRepos.add(repo.id)
    throw new NoForgeError(result.error.message)
  }
  return result.items.map((item) =>
    option({ kind: item.type === 'mr' ? 'mr' : 'issue', ...pick(item) })
  )
}

class NoForgeError extends Error {}

function pick(item: { number: number; title: string; url: string }) {
  return { number: item.number, title: item.title, url: item.url }
}

function mergeOptions(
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

/** The PRs and issues `#query` can pick, for the repository of the chat's workspace. Reads go through
 *  the same store and runtime routes the PR panels and Cmd-J use, so remote hosts answer for theirs.
 *  `query` is null while no `#` token is open. */
export function useNativeChatWorkItemReferences(args: {
  query: string | null
  terminalTabId: string
  structuredWorktreeId?: string
}): NativeChatWorkItemReferences {
  const { query, terminalTabId, structuredWorktreeId } = args
  const open = query !== null
  const worktreeId = useAppStore((state) =>
    open ? (structuredWorktreeId ?? findNativeChatTabOwnerWorktreeId(state, terminalTabId)) : null
  )
  const repos = useAppStore((state) => (open ? state.repos : null))
  const source = useMemo(
    () => (worktreeId && repos ? resolveSource(useAppStore.getState(), worktreeId) : null),
    [worktreeId, repos]
  )
  // The branch's PR as the Checks panel already resolved it; picking never starts a PR lookup.
  const branchPR = useAppStore((state) => {
    if (!source || source.provider !== 'github') {
      return null
    }
    const branch = resolveWorktreeBranchLabel(source.worktree)
    if (!branch) {
      return null
    }
    for (const key of getGitHubPRCacheKeyCandidates(source.repo, branch)) {
      const pr = state.prCache[key]?.data
      if (pr) {
        return pr
      }
    }
    return null
  })

  const [base, setBase] = useState<{
    key: string
    items: readonly NativeChatWorkItemOption[]
    failed: boolean
  } | null>(null)
  const [searched, setSearched] = useState<{
    key: string
    items: readonly NativeChatWorkItemOption[]
  } | null>(null)
  const [noForge, setNoForge] = useState<string | null>(null)
  const sourceKey = source ? `${source.provider}:${source.repo.id}` : null

  useEffect(() => {
    if (!source || !sourceKey) {
      return
    }
    let live = true
    const list = source.provider === 'github' ? listGitHub : listGitLab
    list(source, '').then(
      (items) => live && setBase({ key: sourceKey, items, failed: false }),
      (error: unknown) => {
        if (!live) {
          return
        }
        if (error instanceof NoForgeError) {
          setNoForge(sourceKey)
        }
        setBase({ key: sourceKey, items: NO_ITEMS, failed: true })
      }
    )
    return () => {
      live = false
    }
  }, [source, sourceKey])

  const trimmed = query?.trim() ?? ''
  const searchKey = sourceKey && trimmed ? `${sourceKey}\0${trimmed}` : null
  const latestSearch = useRef<string | null>(null)
  useEffect(() => {
    latestSearch.current = searchKey
    if (!source || !searchKey) {
      return
    }
    const timer = setTimeout(() => {
      const number = /^\d+$/.test(trimmed) ? Number(trimmed) : null
      const read =
        number !== null
          ? source.provider === 'github'
            ? readGitHubNumber(source, number).then((item) => (item ? [item] : []))
            : listGitLab(source, trimmed)
          : (source.provider === 'github' ? listGitHub : listGitLab)(source, trimmed)
      read.then(
        (items) => latestSearch.current === searchKey && setSearched({ key: searchKey, items }),
        () => latestSearch.current === searchKey && setSearched({ key: searchKey, items: [] })
      )
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [source, searchKey, trimmed])

  return useMemo((): NativeChatWorkItemReferences => {
    if (!source || !sourceKey || noForge === sourceKey || query === null) {
      return { status: 'unavailable', items: NO_ITEMS }
    }
    const listed = base?.key === sourceKey ? base : null
    const found = searched?.key === searchKey ? searched.items : NO_ITEMS
    const { worktree } = source
    const linkedNumbers = new Set(
      [worktree.linkedPR, worktree.linkedIssue, branchPR?.number].filter(
        (value): value is number => typeof value === 'number'
      )
    )
    const pinned = branchPR
      ? [
          option(
            { kind: 'pr', number: branchPR.number, title: branchPR.title, url: branchPR.url },
            true
          )
        ]
      : []
    const all = mergeOptions(pinned, listed?.items ?? NO_ITEMS, found).map((item) =>
      linkedNumbers.has(item.number) && !item.linked ? { ...item, linked: true } : item
    )
    const matching = mergeOptions(filterWorkItemReferences(all, trimmed), found)
    const isRequest = (item: NativeChatWorkItemOption) => item.kind !== 'issue'
    const ordered = [
      ...matching.filter((item) => isRequest(item) && item.linked),
      ...matching.filter((item) => isRequest(item) && !item.linked),
      ...matching.filter((item) => !isRequest(item) && item.linked),
      ...matching.filter((item) => !isRequest(item) && !item.linked)
    ].slice(0, SHOWN_LIMIT)
    const searching = searchKey !== null && searched?.key !== searchKey
    const status =
      ordered.length > 0
        ? 'ready'
        : !listed || searching
          ? 'loading'
          : listed.failed
            ? 'error'
            : 'ready'
    return { status, items: ordered }
  }, [base, branchPR, noForge, query, searchKey, searched, source, sourceKey, trimmed])
}
