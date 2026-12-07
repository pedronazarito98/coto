/** Two workspace ids in column order, left then right. */
export type SideBySideWorkspacePair = readonly [string, string]

type SideBySideState = {
  sideBySideWorkspaceIds: SideBySideWorkspacePair | null
  activeWorktreeId: string | null
  activeView: string
}

/** The workspace shown beside the active one, or null when the main area is a single column. */
export function selectSideBySideCompanionId(state: SideBySideState): string | null {
  const pair = state.sideBySideWorkspaceIds
  const activeId = state.activeWorktreeId
  if (!pair || !activeId || state.activeView !== 'terminal') {
    return null
  }
  const index = pair.indexOf(activeId)
  return index === -1 ? null : pair[index === 0 ? 1 : 0]
}

/** Opening another workspace from a split column replaces that column, keeping the other one. */
export function followActiveWorkspaceIntoSideBySide(
  pair: SideBySideWorkspacePair | null,
  previousActiveId: string | null,
  nextActiveId: string | null
): SideBySideWorkspacePair | null {
  if (!pair || !nextActiveId || pair.includes(nextActiveId)) {
    return pair
  }
  if (previousActiveId === pair[0]) {
    return [nextActiveId, pair[1]]
  }
  if (previousActiveId === pair[1]) {
    return [pair[0], nextActiveId]
  }
  return null
}

export function dropRemovedSideBySideWorkspaces(
  pair: SideBySideWorkspacePair | null,
  isRemoved: (workspaceId: string) => boolean
): SideBySideWorkspacePair | null {
  return pair && pair.some(isRemoved) ? null : pair
}
