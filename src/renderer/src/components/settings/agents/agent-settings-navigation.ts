import type { TuiAgent } from '../../../../../shared/agent-launch/catalog/tui-agent'
import { isTuiAgent } from '../../../../../shared/agent-launch/catalog/tui-agent-config'

const AGENT_SETTINGS_ROW_PREFIX = 'settings-agent-'
export const AGENT_SETTINGS_TARGET_WAIT_MS = 30_000

export function getAgentSettingsRowId(agent: TuiAgent): string {
  return `${AGENT_SETTINGS_ROW_PREFIX}${agent}`
}

export function isAgentSettingsRowId(target: string): boolean {
  return target.startsWith(AGENT_SETTINGS_ROW_PREFIX)
}

export function agentFromSettingsRowId(target: string): TuiAgent | null {
  const agent = isAgentSettingsRowId(target) ? target.slice(AGENT_SETTINGS_ROW_PREFIX.length) : null
  return isTuiAgent(agent) ? agent : null
}

export function agentSettingsInventoryState(root: ParentNode): 'pending' | 'ready' | 'failed' {
  const inventory = root.querySelector<HTMLElement>('[data-agent-inventory-state]')?.dataset
    .agentInventoryState
  if (inventory === 'ready' || inventory === 'failed') {
    return inventory
  }
  const settings = root.querySelector<HTMLElement>('[data-agent-settings-state]')?.dataset
    .agentSettingsState
  return settings === 'failed' || settings === 'unsupported' ? 'failed' : 'pending'
}
