import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useAppStore } from '@/store'
import {
  createNativeChatComposerWorkspaceSelector,
  type NativeChatComposerWorkspaceTarget
} from '../composer/controls/native-chat-composer-workspace'
import { getWorktreeGitIdentityDisplay } from '../../../../../shared/worktree/row-display/git-identity-display'

/** The chat's machine, checkout and branch, as the composer's footer reads them. */
export function useNativeChatSessionWorkspace(
  tabId: string,
  target: NativeChatComposerWorkspaceTarget
) {
  const { worktreeId, runtimeEnvironmentId, pendingCreationId } = target
  const selector = useMemo(
    () =>
      createNativeChatComposerWorkspaceSelector(tabId, {
        worktreeId,
        runtimeEnvironmentId: runtimeEnvironmentId ?? null,
        pendingCreationId
      }),
    [tabId, worktreeId, runtimeEnvironmentId, pendingCreationId]
  )
  const workspace = useAppStore(useShallow(selector))
  const identity = getWorktreeGitIdentityDisplay(workspace)
  const branchLabel = identity?.kind === 'branch' ? identity.branchName : identity?.shortHead
  return { ...workspace, branchLabel }
}

export type WorktreeChangeTotals = { files: number; added: number; removed: number }

/** Uncommitted files and line counts from the worktree's last git status read. */
export function useWorktreeChangeTotals(
  worktreeId: string | undefined
): WorktreeChangeTotals | null {
  const entries = useAppStore((state) =>
    worktreeId ? state.gitStatusByWorktree[worktreeId] : undefined
  )
  return useMemo(() => {
    if (!entries) {
      return null
    }
    const paths = new Set<string>()
    let added = 0
    let removed = 0
    for (const entry of entries) {
      paths.add(entry.path)
      added += entry.added ?? 0
      removed += entry.removed ?? 0
    }
    return { files: paths.size, added, removed }
  }, [entries])
}
