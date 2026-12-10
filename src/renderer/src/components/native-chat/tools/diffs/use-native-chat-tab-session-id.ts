import { useContext } from 'react'
import { useAppStateValue } from '@/store/retained-views/app-state-view'
import { NativeChatViewTabContext } from '../../pane/ownership/native-chat-view-memory'

/** The structured session behind this chat's tab: where tour notes go and what keys its reviews. */
export function useNativeChatTabSessionId(): string | null {
  const viewTab = useContext(NativeChatViewTabContext)
  return useAppStateValue((state) => {
    if (!viewTab) {
      return null
    }
    const tab = state.unifiedTabsByWorktree[viewTab.worktreeId]?.find(
      (candidate) => candidate.id === viewTab.tabId
    )
    return tab?.contentType === 'agent-session' ? tab.entityId : null
  })
}
