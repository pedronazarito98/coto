import { useEffect, useMemo, useRef, useState } from 'react'
import { useAppStore } from '@/store/index'
import { resolveWorktreeBranchLabel } from '@/lib/workspace/display/worktree-default-display-name'
import { findNativeChatTabOwnerWorktreeId } from '../../pane/ownership/native-chat-tab-owner'
import { getGitHubPRCacheKeyCandidates } from '../../../../../../shared/github/cache/github-cache-key'
import { filterWorkItemReferences } from '../../../../../../shared/native-chat/input/composer/native-chat-work-item-reference'
import {
  listGitHub,
  listGitLab,
  mergeOptions,
  NoForgeError,
  option,
  readGitHubNumber,
  readGitLabNumber,
  resolveCurrentSource,
  resolveSource,
  sourceIdentity,
  sourceScope,
  withLinkedItems,
  type NativeChatWorkItemOption
} from './native-chat-work-item-sources'

export type { NativeChatWorkItemOption } from './native-chat-work-item-sources'

export type NativeChatWorkItemReferences = {
  /** `unavailable`: no forge whose PRs and issues Coto can list here, so `#` stays text. */
  status: 'unavailable' | 'loading' | 'ready' | 'error'
  /** Pull or merge requests first, then issues; each group leads with what this branch links. */
  items: readonly NativeChatWorkItemOption[]
}

const SEARCH_DEBOUNCE_MS = 250
const SHOWN_LIMIT = 20
const NO_ITEMS: readonly NativeChatWorkItemOption[] = []
const BASE_LIST_TTL_MS = 60_000
const baseLists = new Map<string, { items: NativeChatWorkItemOption[]; at: number }>()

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
  // A string, so repo-state churn that leaves this workspace's forge, branch and links alone
  // neither rebuilds the source nor lists again.
  const identity = useAppStore((state) =>
    worktreeId ? sourceIdentity(resolveSource(state, worktreeId)) : null
  )
  const source = useMemo(
    () => (identity && worktreeId ? resolveCurrentSource(worktreeId) : null),
    [identity, worktreeId]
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
  const sourceKey = source ? sourceScope(source) : null
  // Read by the list effects, which rerun only when the repository or query changes.
  // The full identity, so a newly linked PR or issue is read even when it isn't in the first page.
  const baseKey = source ? identity : null
  const sourceRef = useRef(source)
  useEffect(() => {
    sourceRef.current = source
  }, [source])

  useEffect(() => {
    const source = sourceRef.current
    if (!source || !sourceKey || !baseKey) {
      return
    }
    // Each `#` reopens the list; one read serves the openings close behind it.
    const cached = baseLists.get(baseKey)
    if (cached && Date.now() - cached.at < BASE_LIST_TTL_MS) {
      setBase({ key: baseKey, items: cached.items, failed: false })
      return
    }
    let live = true
    const list = source.provider === 'github' ? listGitHub : listGitLab
    list(source, '')
      .then((items) => withLinkedItems(source, items))
      .then(
        (items) => {
          baseLists.set(baseKey, { items, at: Date.now() })
          if (live) {
            setBase({ key: baseKey, items, failed: false })
          }
        },
        (error: unknown) => {
          if (!live) {
            return
          }
          if (error instanceof NoForgeError) {
            setNoForge(sourceKey)
          }
          setBase({ key: baseKey, items: NO_ITEMS, failed: true })
        }
      )
    return () => {
      live = false
    }
  }, [baseKey, sourceKey])

  const trimmed = query?.trim() ?? ''
  const searchKey = sourceKey && trimmed ? `${sourceKey}\0${trimmed}` : null
  const latestSearch = useRef<string | null>(null)
  useEffect(() => {
    latestSearch.current = searchKey
    if (!searchKey) {
      return
    }
    const timer = setTimeout(() => {
      const source = sourceRef.current
      if (!source) {
        return
      }
      const number = /^\d+$/.test(trimmed) ? Number(trimmed) : null
      const read =
        number !== null
          ? source.provider === 'github'
            ? readGitHubNumber(source, number).then((item) => (item ? [item] : []))
            : readGitLabNumber(source, number)
          : (source.provider === 'github' ? listGitHub : listGitLab)(source, trimmed)
      read.then(
        (items) => latestSearch.current === searchKey && setSearched({ key: searchKey, items }),
        () => latestSearch.current === searchKey && setSearched({ key: searchKey, items: [] })
      )
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [searchKey, trimmed])

  return useMemo((): NativeChatWorkItemReferences => {
    if (!source || !sourceKey || noForge === sourceKey || query === null) {
      return { status: 'unavailable', items: NO_ITEMS }
    }
    const listed = base?.key === baseKey ? base : null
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
    const matching = filterWorkItemReferences(all, trimmed)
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
  }, [base, baseKey, branchPR, noForge, query, searchKey, searched, source, sourceKey, trimmed])
}
