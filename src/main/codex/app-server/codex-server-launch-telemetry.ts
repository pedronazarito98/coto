import type { EventProps } from '#shared/telemetry/telemetry-event-classification'

export type CodexServerMode = EventProps<'codex_server_launched'>['mode']
export type CodexServerFallbackReason = NonNullable<EventProps<'codex_server_launched'>['reason']>
export type CodexSharedServerProblemReason = EventProps<'codex_shared_server_problem'>['reason']
type ProblemProps = EventProps<'codex_shared_server_problem'>
export type CodexSharedServerProblemStage = NonNullable<ProblemProps['stage']>
export type CodexSharedServerProblemFacts = {
  props: Omit<ProblemProps, 'reason' | 'auth_mode' | 'stage'> & {
    stage: CodexSharedServerProblemStage
  }
  readAuthMode: () => Promise<NonNullable<ProblemProps['auth_mode']>>
}

// Keep upstream callers typed without installing trackers.
export function reportCodexServerLaunch(
  _mode: CodexServerMode,
  _reason?: CodexServerFallbackReason
): void {}

export function reportCodexServerStarted(_mode: CodexServerMode, _relayed: boolean): boolean {
  return false
}

export function reportCodexSharedServerProblem(
  _reason: CodexSharedServerProblemReason,
  _facts: CodexSharedServerProblemFacts,
  _counted?: boolean
): void {}
