import { useMemo } from 'react'
import type {
  AgentJournalRenderItem,
  AgentJournalSubmission
} from '../../../../../../shared/agent-session/journal/agent-session-journal-types'
import type { AgentSessionLatestTurn } from '../../../../../../shared/agent-session/agent-session-wire'
import type { StructuredAgentSessionHostWork } from '../../session/structured/use-structured-agent-session-transport-state'
import type { NativeChatTranscriptSlot } from './native-chat-transcript-slots'
import { splitNativeChatSlotsWaitingBehindLiveTurn } from './native-chat-transcript-slot-selection'

/** A message waiting behind the live turn draws after that turn's live activity, not inside it. */
export function useNativeChatSlotsWaitingBehindLiveTurn(
  slots: readonly NativeChatTranscriptSlot[],
  journalItems: readonly AgentJournalRenderItem[] | undefined,
  stopping: boolean,
  journalSubmissions: readonly AgentJournalSubmission[] | undefined,
  latestTurn: AgentSessionLatestTurn | null | undefined,
  hostWork: StructuredAgentSessionHostWork | undefined
): ReturnType<typeof splitNativeChatSlotsWaitingBehindLiveTurn> {
  return useMemo(
    () =>
      splitNativeChatSlotsWaitingBehindLiveTurn(slots, journalItems, stopping, journalSubmissions, {
        latestTurn,
        ...hostWork
      }),
    [slots, journalItems, stopping, journalSubmissions, latestTurn, hostWork]
  )
}
