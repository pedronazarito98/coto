import {
  agentHookSettingsForOtherHost,
  normalizeAgentHookWriteTarget,
  readAgentHookAdmissionPhase,
  type AgentHookWriteTarget
} from '../../shared/agent-hook-listener/configuration/agent-hook-consent'
import {
  isAgentStatusHooksEnabled,
  isAgentStatusHooksEnabledForAgent,
  type AgentStatusHooksSettings
} from '../../shared/agent-hook-listener/configuration/agent-status-hooks-setting'
import type { TuiAgent } from '../../shared/agent-launch/catalog/tui-agent'
import { agentKindToTuiAgent } from '../../shared/agent-status/identity/agent-kind'
import type { GlobalSettings } from '../../shared/settings/global-settings-types'
import type { EventProps } from '../../shared/telemetry/telemetry-event-classification'
import {
  agentHookBirthCheckResult,
  pendingAgentHookBirthProof
} from '../agent-hooks/installation/agent-hook-birth-proof'
import { agentHookHostSettings } from '../agent-hooks/installation/agent-hook-host-settings'
import { lastHookOutcome } from '../agent-hooks/installation/managed-agent-hook-status-report'
import type { Store } from '../persistence/loading-store/store'
import { track } from './client'

export type TerminalAgentStartHookContext = {
  settings: GlobalSettings | undefined
  host: NonNullable<EventProps<'agent_started'>['host']>
  launchAgent?: TuiAgent
  paneKey: string | null
  freshStart: boolean
}

// Never assigned, so hook ingestion has no observer to call.
export const firstHookHeardObserver: {
  readonly onHook:
    | ((
        agentType: string | null | undefined,
        host: EventProps<'agent_hook_first_heard'>['host'],
        paneKey: string
      ) => void)
    | null
} = { onHook: null }

const agentHookProfile = (settings: AgentStatusHooksSettings) =>
  readAgentHookAdmissionPhase(settings) !== null ? ('new' as const) : ('not_new' as const)

const agentHookSurface = (
  settings: Partial<Pick<GlobalSettings, 'agentDefaultSurface'>> | null | undefined
) => (settings?.agentDefaultSurface === 'chat' ? ('chat' as const) : ('terminal' as const))

const agentHookState = (settings: AgentStatusHooksSettings, pendingBirthProof = false) =>
  pendingBirthProof || readAgentHookAdmissionPhase(settings) === 'waiting'
    ? ('waiting' as const)
    : isAgentStatusHooksEnabled(settings)
      ? ('on' as const)
      : ('off' as const)

export function buildTerminalAgentStartHookTelemetry(
  { settings, host, launchAgent, paneKey, freshStart }: TerminalAgentStartHookContext,
  agentKind: EventProps<'agent_started'>['agent_kind']
) {
  const tuiAgent = launchAgent ?? agentKindToTuiAgent(agentKind)
  const target = tuiAgent ? normalizeAgentHookWriteTarget(tuiAgent) : null
  if (!target || !tuiAgent) {
    return undefined
  }
  if (!settings) {
    return { props: { host }, firstStart: undefined }
  }
  const pending = host === 'local' && pendingAgentHookBirthProof() !== null
  const hostSettings =
    host === 'wsl'
      ? agentHookHostSettings(settings, true)
      : host === 'ssh'
        ? agentHookSettingsForOtherHost(settings)
        : settings
  const hooks =
    host === 'local' && (pending || readAgentHookAdmissionPhase(settings) === 'waiting')
      ? ('waiting' as const)
      : isAgentStatusHooksEnabledForAgent(hostSettings, tuiAgent)
        ? ('on' as const)
        : ('off' as const)
  const outcome = host === 'local' ? lastHookOutcome(target) : undefined
  const hook_setup = !outcome
    ? ('unknown' as const)
    : outcome.state === 'skipped'
      ? (outcome.skipReason ?? ('unknown' as const))
      : outcome.state
  return {
    props: {
      ...(pending ? {} : { hook_profile: agentHookProfile(settings) }),
      hooks,
      hook_setup,
      host
    },
    ...(host !== 'ssh' && hooks === 'on' && freshStart && paneKey
      ? { firstStart: { paneKey, agent: target } }
      : {})
  }
}

export function recordAgentHookSetupEnded(
  store: Pick<Store, 'getSettings'>,
  outcome: EventProps<'agent_hook_setup_ended'>['outcome'],
  pendingBirthProof: boolean
): boolean {
  try {
    const settings = store.getSettings()
    const state = agentHookState(settings, pendingBirthProof)
    const birthCheck =
      agentHookBirthCheckResult(store) ??
      (readAgentHookAdmissionPhase(settings) !== null
        ? ({ check: 'new', check_reason: 'clean' } as const)
        : ({ check: 'pending' } as const))
    return track('agent_hook_setup_ended', {
      outcome,
      surface: agentHookSurface(settings),
      hooks: state === 'waiting' ? 'undecided' : state,
      ...birthCheck
    })
  } catch {
    return false
  }
}

export function noteFirstTerminalAgentStart(_paneKey: string, _agent: AgentHookWriteTarget): void {}
