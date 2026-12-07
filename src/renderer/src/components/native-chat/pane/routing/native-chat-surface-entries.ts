import type { Tab, TabGroup } from '../../../../../../shared/workspace-layout/tab-groups/tab-types'
import type { useAppStore } from '@/store'
import type { WorktreeRuntimeOwnerState } from '@/lib/workspace/ownership/worktree-runtime-owner-state'
import {
  sameStructuredAgentSessionOwnerInputs,
  snapshotStructuredAgentSessionOwnerInputs
} from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import type { ShownNativeChatSurfaceEntry } from './native-chat-surface-slots'
import { resolveShownEntries } from './native-chat-shown-entries'

const EMPTY_UNIFIED_TABS: readonly Tab[] = []
const EMPTY_GROUPS: readonly TabGroup[] = []

function sameEntry(a: ShownNativeChatSurfaceEntry, b: ShownNativeChatSurfaceEntry): boolean {
  return (
    a.worktreeId === b.worktreeId &&
    a.tab === b.tab &&
    a.groupId === b.groupId &&
    a.owner === b.owner &&
    a.isActive === b.isActive &&
    a.isFocusedGroup === b.isFocusedGroup &&
    a.preparingHandoff === b.preparingHandoff &&
    a.hasSplitGroups === b.hasSplitGroups &&
    a.handoffId === b.handoffId
  )
}

export function sameEntries(
  a: readonly ShownNativeChatSurfaceEntry[],
  b: readonly ShownNativeChatSurfaceEntry[]
): boolean {
  return a.length === b.length && a.every((entry, index) => sameEntry(entry, b[index]!))
}

const EMPTY_ENTRIES: readonly ShownNativeChatSurfaceEntry[] = []

/**
 * Memoized store selector for visible structured chat surfaces.
 * Short-circuits on keyed slice references with zero tab traversal on unrelated store writes,
 * and checks all legacy workspace-owner inputs whenever any shown tab lacks an executionHostId.
 */
export function createNativeChatSurfaceEntriesSelector(): (
  state: ReturnType<typeof useAppStore.getState>,
  activeWorktreeId: string | null,
  isTerminalViewActive: boolean,
  companionWorktreeId?: string | null
) => readonly ShownNativeChatSurfaceEntry[] {
  let cached: {
    activeWorktreeId: string | null
    activeTabs: readonly Tab[]
    activeGroups: readonly TabGroup[]
    activeGroupId: string | undefined
    activeTabIndexes: Map<string, number>
    pendingId: string | null
    handoffWorktreeId: string | null
    handoffTabs: readonly Tab[]
    handoffGroups: readonly TabGroup[]
    handoffActiveGroupId: string | undefined
    handoffTabIndexes: Map<string, number>
    companionWorktreeId: string | null
    companionTabs: readonly Tab[]
    companionGroups: readonly TabGroup[]
    companionTabIndexes: Map<string, number>
    needsOwnerInputs: boolean
    ownerInputs: WorktreeRuntimeOwnerState | null
    entries: readonly ShownNativeChatSurfaceEntry[]
  } | null = null

  return (state, activeWorktreeId, isTerminalViewActive, requestedCompanionWorktreeId = null) => {
    if (!isTerminalViewActive) {
      cached = null
      return EMPTY_ENTRIES
    }
    const activeTabs = activeWorktreeId
      ? (state.unifiedTabsByWorktree[activeWorktreeId] ?? EMPTY_UNIFIED_TABS)
      : EMPTY_UNIFIED_TABS
    const activeGroups = activeWorktreeId
      ? (state.groupsByWorktree[activeWorktreeId] ?? EMPTY_GROUPS)
      : EMPTY_GROUPS
    const activeGroupId = activeWorktreeId
      ? state.activeGroupIdByWorktree[activeWorktreeId]
      : undefined
    const pendingId = state.activePendingCreationId ?? null
    const pending = pendingId ? state.pendingWorktreeCreations[pendingId] : undefined
    const handoffWorktreeId =
      pending?.chatInputHandedOff && pending.worktreeId ? pending.worktreeId : null
    const companionWorktreeId =
      requestedCompanionWorktreeId !== activeWorktreeId ? requestedCompanionWorktreeId : null
    const hasDistinctHandoff = Boolean(
      handoffWorktreeId &&
      handoffWorktreeId !== activeWorktreeId &&
      handoffWorktreeId !== companionWorktreeId
    )
    const companionTabs = companionWorktreeId
      ? (state.unifiedTabsByWorktree[companionWorktreeId] ?? EMPTY_UNIFIED_TABS)
      : EMPTY_UNIFIED_TABS
    const companionGroups = companionWorktreeId
      ? (state.groupsByWorktree[companionWorktreeId] ?? EMPTY_GROUPS)
      : EMPTY_GROUPS
    const handoffTabs = hasDistinctHandoff
      ? (state.unifiedTabsByWorktree[handoffWorktreeId!] ?? EMPTY_UNIFIED_TABS)
      : EMPTY_UNIFIED_TABS
    const handoffGroups = hasDistinctHandoff
      ? (state.groupsByWorktree[handoffWorktreeId!] ?? EMPTY_GROUPS)
      : EMPTY_GROUPS
    const handoffActiveGroupId = hasDistinctHandoff
      ? state.activeGroupIdByWorktree[handoffWorktreeId!]
      : undefined

    if (
      cached &&
      cached.activeWorktreeId === activeWorktreeId &&
      cached.activeTabs === activeTabs &&
      cached.activeGroups === activeGroups &&
      cached.activeGroupId === activeGroupId &&
      cached.pendingId === pendingId &&
      cached.handoffWorktreeId === handoffWorktreeId &&
      cached.handoffTabs === handoffTabs &&
      cached.handoffGroups === handoffGroups &&
      cached.handoffActiveGroupId === handoffActiveGroupId &&
      cached.companionWorktreeId === companionWorktreeId &&
      cached.companionTabs === companionTabs &&
      cached.companionGroups === companionGroups &&
      (!cached.needsOwnerInputs ||
        (cached.ownerInputs !== null &&
          sameStructuredAgentSessionOwnerInputs(cached.ownerInputs, state)))
    ) {
      return cached.entries
    }

    const nextEntries: ShownNativeChatSurfaceEntry[] = []
    let needsOwnerInputs = false
    let activeTabIndexes = new Map<string, number>()
    let handoffTabIndexes = new Map<string, number>()
    let companionTabIndexes = new Map<string, number>()
    if (activeWorktreeId) {
      const isHandoffActive = handoffWorktreeId === activeWorktreeId
      const resolved = resolveShownEntries(
        state,
        activeWorktreeId,
        activeTabs,
        activeGroups,
        activeGroupId,
        {
          isActive: true,
          preparingHandoff: isHandoffActive,
          handoffId: isHandoffActive ? pendingId : null
        },
        cached?.activeWorktreeId === activeWorktreeId ? cached.activeTabIndexes : undefined
      )
      nextEntries.push(...resolved.entries)
      needsOwnerInputs ||= resolved.needsOwnerInputs
      activeTabIndexes = resolved.tabIndexes
    }
    if (companionWorktreeId) {
      const isHandoffCompanion = handoffWorktreeId === companionWorktreeId
      // Side-by-side column: shown and live, but keyboard focus stays with the active workspace.
      const resolved = resolveShownEntries(
        state,
        companionWorktreeId,
        companionTabs,
        companionGroups,
        undefined,
        {
          isActive: true,
          preparingHandoff: isHandoffCompanion,
          handoffId: isHandoffCompanion ? pendingId : null
        },
        cached?.companionWorktreeId === companionWorktreeId ? cached.companionTabIndexes : undefined
      )
      nextEntries.push(...resolved.entries)
      needsOwnerInputs ||= resolved.needsOwnerInputs
      companionTabIndexes = resolved.tabIndexes
    }
    if (hasDistinctHandoff && handoffWorktreeId) {
      const resolved = resolveShownEntries(
        state,
        handoffWorktreeId,
        handoffTabs,
        handoffGroups,
        handoffActiveGroupId,
        {
          isActive: false,
          preparingHandoff: true,
          handoffId: pendingId
        },
        cached?.handoffWorktreeId === handoffWorktreeId ? cached.handoffTabIndexes : undefined
      )
      nextEntries.push(...resolved.entries)
      needsOwnerInputs ||= resolved.needsOwnerInputs
      handoffTabIndexes = resolved.tabIndexes
    }

    const entries =
      cached && sameEntries(cached.entries, nextEntries) ? cached.entries : nextEntries
    cached = {
      activeWorktreeId,
      activeTabs,
      activeGroups,
      activeGroupId,
      activeTabIndexes,
      pendingId,
      handoffWorktreeId,
      handoffTabs,
      handoffGroups,
      handoffActiveGroupId,
      handoffTabIndexes,
      companionWorktreeId,
      companionTabs,
      companionGroups,
      companionTabIndexes,
      needsOwnerInputs,
      ownerInputs: needsOwnerInputs ? snapshotStructuredAgentSessionOwnerInputs(state) : null,
      entries
    }
    return entries
  }
}
