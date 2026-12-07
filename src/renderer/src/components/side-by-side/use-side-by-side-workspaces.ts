import { useMemo } from 'react'
import { useAppStore } from '@/store'
import type { AppState } from '@/store/types'
import { useWorktreeMap } from '@/store/slices/worktrees/listing/use-worktree-catalog'
import { selectFolderWorkspaces } from '@/store/workspaces/catalog/workspace-record-fields'
import { selectKnownWorktreeById } from '@/store/workspaces/selection/known-worktree-selection'
import { resolveWorktreeDisplayName } from '@/lib/workspace/display/worktree-default-display-name'
import { getWorktreeVisitTimestamp } from '@/lib/workspace/activation/worktree-visit-recency'
import {
  folderWorkspaceKey,
  parseWorkspaceKey
} from '../../../../shared/workspace/identity/workspace-scope'

const MAX_SIDE_BY_SIDE_CHOICES = 8

export type SideBySideWorkspaceChoice = { id: string; name: string }

function selectWorkspaceName(state: AppState, workspaceId: string): string | null {
  const scope = parseWorkspaceKey(workspaceId)
  if (scope?.type === 'folder') {
    return (
      selectFolderWorkspaces(state).find((folder) => folder.id === scope.folderWorkspaceId)?.name ??
      null
    )
  }
  const worktree = selectKnownWorktreeById(state, workspaceId)
  return worktree ? resolveWorktreeDisplayName(worktree) : null
}

export function useSideBySideWorkspaceName(workspaceId: string): string | null {
  return useAppStore((state) => selectWorkspaceName(state, workspaceId))
}

/** Recently visited workspaces that can open beside the active one, most recent first. */
export function useSideBySideWorkspaceChoices(
  activeWorkspaceId: string,
  enabled: boolean
): SideBySideWorkspaceChoice[] {
  const worktreesById = useWorktreeMap()
  const folderWorkspaces = useAppStore((state) => selectFolderWorkspaces(state))
  return useMemo(() => {
    if (!enabled) {
      return []
    }
    // Read once per menu open: subscribing would re-render on every workspace visit.
    const visits = useAppStore.getState().lastVisitedAtByWorktreeId
    const ranked: (SideBySideWorkspaceChoice & { visitedAt: number })[] = []
    for (const [id, worktree] of worktreesById) {
      if (id === activeWorkspaceId || worktree.isArchived) {
        continue
      }
      ranked.push({
        id,
        name: resolveWorktreeDisplayName(worktree),
        visitedAt: getWorktreeVisitTimestamp(visits, worktree) ?? 0
      })
    }
    for (const folder of folderWorkspaces) {
      const id = folderWorkspaceKey(folder.id)
      if (id === activeWorkspaceId || folder.isArchived) {
        continue
      }
      ranked.push({ id, name: folder.name, visitedAt: visits[id] ?? folder.lastActivityAt })
    }
    return ranked
      .sort((a, b) => b.visitedAt - a.visitedAt)
      .slice(0, MAX_SIDE_BY_SIDE_CHOICES)
      .map(({ id, name }) => ({ id, name }))
  }, [activeWorkspaceId, enabled, folderWorkspaces, worktreesById])
}
