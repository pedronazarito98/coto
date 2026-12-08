import { createContext, useContext } from 'react'
import type { AgentSettingsRequest } from './agent-settings-selection'

/** Settings that apply to every agent, shown around the launch defaults in the "All agents" view. */
export type AgentSettingsGeneralContent = {
  lead: React.ReactNode
  trail: React.ReactNode
  /** The view a link or search result last asked for. */
  request: AgentSettingsRequest | null
}

const GeneralContext = createContext<AgentSettingsGeneralContent | null>(null)

// Present only on the Settings page; the composer's Agents dialog keeps the stacked list.
export const AgentSettingsGeneralProvider = GeneralContext.Provider

export function useAgentSettingsGeneral(): AgentSettingsGeneralContent | null {
  return useContext(GeneralContext)
}

/** Keeps the shared settings in view while the agent list can't load (a host notice or loading). */
export function AgentSettingsGeneralStack({
  children
}: {
  children: React.ReactNode
}): React.JSX.Element {
  const general = useAgentSettingsGeneral()
  if (!general) {
    return <>{children}</>
  }
  return (
    <div className="space-y-8">
      {general.lead}
      {children}
      {general.trail}
    </div>
  )
}

const AgentChoiceContext = createContext<(() => void) | null>(null)

export const AgentChoiceProvider = AgentChoiceContext.Provider

/** "Choose per agent" in the master-detail view: opens an agent whose Chat or Terminal can be picked. */
export function useShowAgentChoice(): (() => void) | null {
  return useContext(AgentChoiceContext)
}
