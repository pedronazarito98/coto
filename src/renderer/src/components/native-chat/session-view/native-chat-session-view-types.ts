import type { StructuredAgentSubagentRoster } from '../../../../../shared/agent-session/view/structured-agent-session-subagent-roster'
import type { NativeChatStructuredComposerTransport } from '../composer/submit/native-chat-structured-composer-transport'

/** What the session header and its details column read from the live chat. */
export type NativeChatSessionViewState = {
  transport: NativeChatStructuredComposerTransport
  agentLabel: string
  isWorking: boolean
  workingStartedAt: number | null | undefined
  /** A prompt the person can answer here is open. */
  waiting: boolean
  subagentRoster: StructuredAgentSubagentRoster
}
