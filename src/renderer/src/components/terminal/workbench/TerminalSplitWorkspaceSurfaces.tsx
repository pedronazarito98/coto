import { useEffect, useRef } from 'react'
import { useAppStore } from '@/store'
import { focusSideBySideColumn } from '@/lib/workspace/side-by-side/side-by-side-actions'
import { SideBySideColumnHeader } from '../../side-by-side/SideBySideColumnHeader'
import { useAnyBrowserGuestNeedsPaint } from '../../browser-pane/host-guest/retention/browser-guest-paint-retention'
import { NativeChatSurfaceHost } from '../../native-chat/pane/routing/NativeChatSurfaceHost'
import { WorktreeSplitSurface } from './TerminalWorktreeSplitSurface'
import { selectParkedEquivalentMountTabIds } from '../workspace-mounting/startup-terminal-tab-hold'
import { hasPendingBackgroundMounts } from '../workspace-mounting/activation-deferred-tab-admission'
import type { TerminalController } from './use-terminal-controller'

const SIDE_BY_SIDE_SURFACE_PLACEMENT: readonly string[] = [
  'top-8 bottom-0 left-0 w-1/2',
  'top-8 bottom-0 right-0 w-1/2 border-l border-border'
]
const SIDE_BY_SIDE_HEADER_PLACEMENT: readonly string[] = [
  'top-0 left-0 w-1/2',
  'top-0 right-0 w-1/2 border-l'
]

export function TerminalSplitWorkspaceSurfaces({
  controller
}: {
  controller: TerminalController
}): React.JSX.Element | null {
  const {
    activationDeferredMountTabIdsByWorktreeRef,
    activeGroupIdByWorktree,
    activeView,
    activityTerminalPortals,
    anyMountedWorktreeHasLayout,
    backgroundMountTabIdsByWorktreeRef,
    effectiveActiveLayout,
    effectiveParkedTerminalWorktreeIds,
    forceParkedTerminalWorktreeIds,
    getEffectiveLayoutForWorktree,
    prewarmLeasesRef,
    measurableBackgroundWorktreeIdsRef,
    mountedWorktreeIdsRef,
    renderedActiveWorktreeId,
    sideBySideCompanionWorktreeId,
    startupTerminalTabHold,
    workspaceSurfaceIdSet,
    workspaceSurfaces
  } = controller
  // Every browser guest has this and TerminalSurface as ancestors; both must allow compositing for remote control to receive frames.
  const retainBrowserGuestPaint = useAnyBrowserGuestNeedsPaint(!effectiveActiveLayout)
  const sideBySideIds = useAppStore((state) => state.sideBySideWorkspaceIds)
  const setSideBySideWorkspaceIds = useAppStore((state) => state.setSideBySideWorkspaceIds)
  useEffect(() => {
    if (sideBySideIds?.some((id) => !workspaceSurfaceIdSet.has(id))) {
      setSideBySideWorkspaceIds(null)
    }
  }, [setSideBySideWorkspaceIds, sideBySideIds, workspaceSurfaceIdSet])
  const containerRef = useRef<HTMLDivElement | null>(null)
  if (!anyMountedWorktreeHasLayout) {
    return null
  }
  const activeChatWorktreeId =
    activeView === 'terminal' && Boolean(effectiveActiveLayout) ? renderedActiveWorktreeId : null
  // Both columns need a mounted surface; a companion still activating keeps one column.
  const columnIds =
    activeChatWorktreeId &&
    sideBySideCompanionWorktreeId &&
    sideBySideIds?.every(
      (id) => mountedWorktreeIdsRef.current.has(id) && getEffectiveLayoutForWorktree(id)
    )
      ? sideBySideIds
      : null
  const companionChatWorktreeId = columnIds ? sideBySideCompanionWorktreeId : null
  const focusColumnUnderPointer = (event: React.PointerEvent<HTMLDivElement>): void => {
    const rect = containerRef.current?.getBoundingClientRect()
    // Closing a column must not first focus it.
    if (!columnIds || !rect || (event.target as Element).closest('[data-side-by-side-close]')) {
      return
    }
    focusSideBySideColumn(columnIds[event.clientX < rect.left + rect.width / 2 ? 0 : 1])
  }
  return (
    <div
      ref={containerRef}
      onPointerDownCapture={columnIds ? focusColumnUnderPointer : undefined}
      className={`relative flex flex-1 min-w-0 min-h-0 overflow-hidden${
        effectiveActiveLayout
          ? ''
          : retainBrowserGuestPaint
            ? ' opacity-0 pointer-events-none'
            : ' hidden'
      }`}
    >
      {workspaceSurfaces
        .filter((workspace) => mountedWorktreeIdsRef.current.has(workspace.id))
        .map((workspace) => {
          const layout = getEffectiveLayoutForWorktree(workspace.id)
          if (!layout) {
            return null
          }
          const column = columnIds ? columnIds.indexOf(workspace.id) : -1
          const isVisible =
            activeView === 'terminal' &&
            (workspace.id === renderedActiveWorktreeId || column !== -1)
          const shouldMeasureHiddenWorktree =
            !isVisible && measurableBackgroundWorktreeIdsRef.current.has(workspace.id)
          const shouldColdParkTerminalPanes =
            !isVisible &&
            !shouldMeasureHiddenWorktree &&
            effectiveParkedTerminalWorktreeIds.has(workspace.id)
          return (
            <WorktreeSplitSurface
              key={`tab-groups-${workspace.id}`}
              placementClassName={SIDE_BY_SIDE_SURFACE_PLACEMENT[column] ?? 'inset-0'}
              worktreeId={workspace.id}
              worktreePath={workspace.path}
              layout={layout}
              focusedGroupId={activeGroupIdByWorktree[workspace.id]}
              isVisible={isVisible}
              shouldMeasureHiddenWorktree={shouldMeasureHiddenWorktree}
              prewarmStage={
                shouldMeasureHiddenWorktree
                  ? (prewarmLeasesRef.current.get(workspace.id) ?? null)
                  : null
              }
              shouldColdParkTerminalPanes={shouldColdParkTerminalPanes}
              isForceParked={forceParkedTerminalWorktreeIds.has(workspace.id)}
              activityTerminalPortals={activityTerminalPortals}
              backgroundMountTabIds={
                backgroundMountTabIdsByWorktreeRef.current.get(workspace.id) ?? null
              }
              hasPendingBackgroundMounts={hasPendingBackgroundMounts(
                backgroundMountTabIdsByWorktreeRef.current.get(workspace.id) ?? null
              )}
              activationDeferredMountTabIds={selectParkedEquivalentMountTabIds(
                activationDeferredMountTabIdsByWorktreeRef.current.get(workspace.id),
                startupTerminalTabHold,
                workspace.id
              )}
            />
          )
        })}
      {columnIds?.map((id, column) => (
        <SideBySideColumnHeader
          key={`side-by-side-header-${id}`}
          workspaceId={id}
          isActive={id === renderedActiveWorktreeId}
          className={SIDE_BY_SIDE_HEADER_PLACEMENT[column]!}
        />
      ))}
      <NativeChatSurfaceHost
        activeWorktreeId={activeChatWorktreeId}
        companionWorktreeId={companionChatWorktreeId}
        isTerminalViewActive={activeView === 'terminal'}
      />
    </div>
  )
}
