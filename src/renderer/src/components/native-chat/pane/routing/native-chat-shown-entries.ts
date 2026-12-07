import type { Tab, TabGroup } from '../../../../../../shared/workspace-layout/tab-groups/tab-types'
import type { useAppStore } from '@/store'
import { structuredAgentSessionOwnerForTab } from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import { isStructuredTab } from '../../../../../../shared/agent-session/view/structured-agent-session-tab'
import type {
  ShownNativeChatSurfaceEntry,
  StructuredAgentSessionTab
} from './native-chat-surface-slots'

function isStructuredAgentSessionTab(tab: Tab): tab is StructuredAgentSessionTab {
  return isStructuredTab(tab) && Boolean(tab.agentSessionAgent)
}

/** Chat surfaces for each split group's active structured tab in one workspace. */
export function resolveShownEntries(
  state: ReturnType<typeof useAppStore.getState>,
  worktreeId: string,
  unifiedTabs: readonly Tab[],
  groups: readonly TabGroup[],
  activeGroupId: string | undefined,
  options: { isActive: boolean; preparingHandoff: boolean; handoffId: string | null },
  hintIndexes?: ReadonlyMap<string, number>
): {
  entries: ShownNativeChatSurfaceEntry[]
  needsOwnerInputs: boolean
  tabIndexes: Map<string, number>
} {
  const tabIndexes = new Map<string, number>()
  if (unifiedTabs.length === 0 || groups.length === 0) {
    return { entries: [], needsOwnerInputs: false, tabIndexes }
  }
  const wantedTabIds = new Set<string>()
  for (const group of groups) {
    if (group.activeTabId) {
      wantedTabIds.add(group.activeTabId)
    }
  }
  if (wantedTabIds.size === 0) {
    return { entries: [], needsOwnerInputs: false, tabIndexes }
  }
  const tabById = new Map<string, StructuredAgentSessionTab>()
  if (hintIndexes && hintIndexes.size > 0) {
    for (const tabId of wantedTabIds) {
      const hint = hintIndexes.get(tabId)
      if (hint === undefined || hint >= unifiedTabs.length) {
        continue
      }
      const candidate = unifiedTabs[hint]
      if (candidate?.id !== tabId) {
        continue
      }
      tabIndexes.set(tabId, hint)
      if (isStructuredAgentSessionTab(candidate)) {
        tabById.set(tabId, candidate)
      }
      wantedTabIds.delete(tabId)
    }
  }
  if (wantedTabIds.size > 0) {
    for (let index = 0; index < unifiedTabs.length; index += 1) {
      const tab = unifiedTabs[index]!
      if (!wantedTabIds.has(tab.id)) {
        continue
      }
      tabIndexes.set(tab.id, index)
      if (isStructuredAgentSessionTab(tab)) {
        tabById.set(tab.id, tab)
      }
      wantedTabIds.delete(tab.id)
      if (wantedTabIds.size === 0) {
        break
      }
    }
  }
  if (tabById.size === 0) {
    return { entries: [], needsOwnerInputs: false, tabIndexes }
  }
  const entries: ShownNativeChatSurfaceEntry[] = []
  const hasSplitGroups = groups.length > 1
  let needsOwnerInputs = false
  for (const group of groups) {
    if (!group.activeTabId) {
      continue
    }
    const tab = tabById.get(group.activeTabId)
    if (!tab) {
      continue
    }
    if (!tab.executionHostId) {
      needsOwnerInputs = true
    }
    const owner = structuredAgentSessionOwnerForTab(state, tab)
    if (!owner) {
      continue
    }
    entries.push({
      worktreeId,
      tab,
      groupId: group.id,
      owner,
      isActive: options.isActive,
      isFocusedGroup: options.isActive && group.id === activeGroupId,
      preparingHandoff: options.preparingHandoff,
      hasSplitGroups,
      handoffId: options.handoffId
    })
  }
  return { entries, needsOwnerInputs, tabIndexes }
}
