import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import { AGENTS_INSTALLED_SECTION_ID } from '../agents-search'
import { agentFromSettingsRowId } from '../agent-settings-navigation'

/** What the Agents page's detail column shows. */
export type AgentSettingsSelection = 'general' | 'available' | TuiAgent

/**
 * The view to draw. A pick wins; a search without one lists the settings every agent shares; with
 * no pick, or a pick that's no longer listed, the default agent opens, then the first installed one.
 */
export function resolveAgentSettingsSelection({
  picked,
  searching,
  installed,
  available,
  defaultAgent
}: {
  picked: AgentSettingsSelection | null
  searching: boolean
  installed: readonly TuiAgent[]
  available: readonly TuiAgent[]
  defaultAgent: string | null | undefined
}): AgentSettingsSelection {
  if (picked === 'general' || (picked === null && searching)) {
    return 'general'
  }
  if (picked === 'available' || (picked !== null && available.includes(picked))) {
    return available.length > 0 ? 'available' : 'general'
  }
  if (picked !== null && installed.includes(picked)) {
    return picked
  }
  const fallback = installed.find((agent) => agent === defaultAgent) ?? installed[0]
  return fallback ?? 'general'
}

/** The view a Settings link into Agents asks for: one agent's row, or a setting every agent shares. */
export function agentSettingsSelectionForTarget(
  sectionId: string | undefined
): AgentSettingsSelection | null {
  if (!sectionId) {
    return null
  }
  return sectionId === AGENTS_INSTALLED_SECTION_ID
    ? null
    : (agentFromSettingsRowId(sectionId) ?? 'general')
}

/** A Settings link or search result asking Agents for a view; a new serial repeats the same ask. */
export type AgentSettingsRequest = { selection: AgentSettingsSelection | null; serial: number }

export function nextAgentSettingsRequest(
  previous: AgentSettingsRequest | null,
  sectionId: string | undefined
): AgentSettingsRequest {
  return {
    selection: agentSettingsSelectionForTarget(sectionId),
    serial: (previous?.serial ?? 0) + 1
  }
}
