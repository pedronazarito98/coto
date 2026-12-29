import type { AgentHookEventPayload } from '#shared/agent-hook-listener/listener-event'
import type { EnrichedAgentHookEventPayload } from './status-row-types'

/** Keeps upstream's server parts typed; prompts are never hashed, remembered or counted. */
export class PromptSentTelemetry {
  trackAccepted(
    _payload: AgentHookEventPayload,
    _previousStatus: EnrichedAgentHookEventPayload | undefined
  ): void {}

  trackedPaneKeys(): Iterable<string> {
    return []
  }

  move(_fromPaneKey: string, _toPaneKey: string): void {}

  forget(_paneKey: string): void {}

  clear(): void {}
}
