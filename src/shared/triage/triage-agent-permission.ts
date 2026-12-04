import { analyzeAgentChoiceWords } from '../agent-launch/permissions/agent-permission-args'
import {
  agentPermissionArgs,
  agentPermissionHasTerminalChoice,
  type AgentPermissionChoice
} from '../agent-launch/permissions/tui-agent-permission-choice'
import {
  quoteStartupArg,
  tokenizeStartupCommand
} from '../agent-launch/startup/tui-agent-startup-shell'
import type { TuiAgent } from '../agent-launch/catalog/tui-agent'

/** Triage reads Coto's own data, so its agent must ask before acting whatever the saved default is. */
export function triagePermissionChoice(agent: TuiAgent): AgentPermissionChoice {
  return agentPermissionHasTerminalChoice(agent, 'ask') ? 'ask' : 'own'
}

/** Flags that put the agent in its asking mode; empty when Coto has no such recipe for it. */
export function triagePermissionArgs(agent: TuiAgent): string {
  return agentPermissionArgs(agent, triagePermissionChoice(agent))
}

/** A custom command can carry its own bypass flag, which no launch override removes. */
export function agentCommandSetsPermission(agent: TuiAgent, command: string | undefined): boolean {
  const parsed = tokenizeStartupCommand(command ?? '', 'posix')
  return parsed.ok && analyzeAgentChoiceWords(agent, parsed.tokens).carrierIndices.length > 0
}

/** Saved Arguments minus every permission option and its value (`--dangerously-skip-permissions`, `--mode yolo`); null when they cannot be split safely. */
export function withoutAgentPermissionArgs(agent: TuiAgent, text: string): string | null {
  const parsed = tokenizeStartupCommand(text, 'posix')
  if (!parsed.ok) {
    return null
  }
  const { roles, carrierIndices } = analyzeAgentChoiceWords(agent, parsed.tokens)
  // After an unknown option a carrier's value cannot be located, so no safe subset exists.
  if (carrierIndices.length > 0 && roles.includes('uncertain')) {
    return null
  }
  const dropped = new Set<number>()
  for (const index of carrierIndices) {
    dropped.add(index)
    const name = roles[index]?.startsWith('option:') ? roles[index].slice('option:'.length) : null
    for (let next = index + 1; name && roles[next] === `value:${name}`; next++) {
      dropped.add(next)
    }
  }
  return parsed.tokens
    .filter((_, index) => !dropped.has(index))
    .map((token) => (/^[A-Za-z0-9_./:=@-]+$/.test(token) ? token : quoteStartupArg(token, 'posix')))
    .join(' ')
}
