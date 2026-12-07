import { useAppStore } from '@/store'
import { activateAndRevealWorkspace } from '../activation/worktree-activation'

/** Opens a workspace in a column beside the active one and focuses it. */
export function openWorkspaceSideBySide(workspaceId: string): void {
  const { activeWorktreeId, setSideBySideWorkspaceIds } = useAppStore.getState()
  if (activeWorktreeId === workspaceId) {
    return
  }
  if (activeWorktreeId) {
    setSideBySideWorkspaceIds([activeWorktreeId, workspaceId])
  }
  if (!activateAndRevealWorkspace(workspaceId)) {
    setSideBySideWorkspaceIds(null)
  }
}

export function focusSideBySideColumn(workspaceId: string): void {
  if (useAppStore.getState().activeWorktreeId !== workspaceId) {
    activateAndRevealWorkspace(workspaceId)
  }
}

/** Closing either column leaves the other one as the single workspace. */
export function closeSideBySideColumn(workspaceId: string): void {
  const {
    sideBySideWorkspaceIds: pair,
    activeWorktreeId,
    setSideBySideWorkspaceIds
  } = useAppStore.getState()
  if (!pair) {
    return
  }
  setSideBySideWorkspaceIds(null)
  const remainingId = pair[0] === workspaceId ? pair[1] : pair[0]
  if (activeWorktreeId === workspaceId) {
    activateAndRevealWorkspace(remainingId)
  }
}
