import { useState } from 'react'
import type { SettingsNavigationTarget } from '../../navigation/settings-navigation-types'
import { nextAgentSettingsRequest, type AgentSettingsRequest } from './agent-settings-selection'

/**
 * The Agents view the latest link asked for. Kept by the page because the navigation target is
 * cleared before the Agents section first mounts; search results add their own requests.
 */
export function useAgentSettingsRequest(target: SettingsNavigationTarget | null): {
  agentSettingsRequest: AgentSettingsRequest | null
  setAgentSettingsRequest: React.Dispatch<React.SetStateAction<AgentSettingsRequest | null>>
} {
  const [request, setRequest] = useState<AgentSettingsRequest | null>(null)
  const [seenTarget, setSeenTarget] = useState(target)
  // Why in render: the page's navigation effect clears the target right after it renders.
  if (seenTarget !== target) {
    setSeenTarget(target)
    if (target?.pane === 'agents' && target.sectionId) {
      setRequest(nextAgentSettingsRequest(request, target.sectionId))
    }
  }
  return { agentSettingsRequest: request, setAgentSettingsRequest: setRequest }
}
