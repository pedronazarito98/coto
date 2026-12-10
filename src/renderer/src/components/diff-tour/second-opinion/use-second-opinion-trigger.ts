import { useEffect, useRef } from 'react'
import { i18n } from '@/i18n/i18n'
import { useAppStore } from '@/store'
import { createNonSecureContextUuid } from '../../../../../shared/identifiers/non-secure-context-uuid'
import {
  diffTourEditFileFromTurnFile,
  diffTourHunksFromEditFile
} from '../../../../../shared/diff-tour/diff-tour-hunks'
import {
  isTrivialSecondOpinionChange,
  parseSecondOpinionFindings,
  secondOpinionFindingOutdated,
  secondOpinionPromptHunks
} from '../../../../../shared/diff-tour/second-opinion-review'
import type { DiffTourHunk } from '../../../../../shared/diff-tour/diff-tour-types'
import { nativeChatRunsSecondOpinion } from '../../../../../shared/native-chat/settings/native-chat-appearance-settings'
import type { NativeChatTurnDiff } from '../../../../../shared/native-chat/tools/native-chat-turn-diffs'
import type { NativeChatMessage } from '../../../../../shared/native-chat/native-chat-types'
import { useNativeChatTabSessionId } from '../../native-chat/tools/diffs/use-native-chat-tab-session-id'
import {
  markSecondOpinionFindingsOutdated,
  putSecondOpinionReview,
  useSecondOpinionStore
} from './second-opinion-store'

// A chat opened later still gets its review if its last turn ended this recently.
const CATCH_UP_MS = 60 * 60 * 1000

/** The hunks the tour shows for a turn, so findings pin to the same ids. */
export function secondOpinionTurnHunks(diff: NativeChatTurnDiff): DiffTourHunk[] {
  return diff.files.map(diffTourEditFileFromTurnFile).flatMap(diffTourHunksFromEditFile)
}

export function useSecondOpinionEnabled(threadId: string | null): boolean {
  const global = useAppStore((state) => nativeChatRunsSecondOpinion(state.settings))
  const own = useSecondOpinionStore((state) =>
    threadId ? state.threads[threadId]?.enabled : undefined
  )
  return own ?? global
}

async function runReview(input: {
  threadId: string
  turnKey: string
  workerAgent: string
  hunks: DiffTourHunk[]
}): Promise<void> {
  const { threadId, turnKey, hunks } = input
  const api = window.api.diffTour
  const at = Date.now()
  putSecondOpinionReview(threadId, { turnKey, status: 'reviewing', findings: [], at })
  markSecondOpinionFindingsOutdated(threadId, turnKey, (finding) =>
    secondOpinionFindingOutdated(finding, hunks)
  )
  const failed = (error: string): void =>
    putSecondOpinionReview(threadId, { turnKey, status: 'failed', error, findings: [], at })
  if (!api) {
    failed('')
    return
  }
  try {
    const result = await api.reviewSecondOpinion({
      requestId: createNonSecureContextUuid(),
      hunks: secondOpinionPromptHunks(hunks),
      language: i18n.language,
      workerAgent: input.workerAgent
    })
    if (result.status !== 'generated') {
      failed(result.status === 'failed' ? result.reason : '')
      return
    }
    const findings = parseSecondOpinionFindings(result.rawOutput, hunks)
    if (!findings) {
      failed('')
      return
    }
    putSecondOpinionReview(threadId, {
      turnKey,
      status: 'done',
      reviewerLabel: result.reviewerLabel,
      findings: findings.map((finding) => ({ ...finding, state: 'open', outdated: false })),
      at
    })
  } catch (error) {
    failed(error instanceof Error ? error.message : String(error))
  }
}

/**
 * Starts a second opinion when this chat's latest turn ends with a change worth reviewing: as it
 * ends while the chat is mounted, or when a chat opens on a turn that ended within the hour.
 */
export function useSecondOpinion(
  workerAgent: string,
  turnKey: string | undefined,
  turnDiffs: ReadonlyMap<string, NativeChatTurnDiff> | undefined,
  working: boolean,
  rows: readonly NativeChatMessage[]
): void {
  const threadId = useNativeChatTabSessionId()
  const turnDiff = turnKey ? turnDiffs?.get(turnKey) : undefined
  const turnEndedAt = rows.findLast((row) => row.timestamp !== null)?.timestamp ?? null
  const enabled = useSecondOpinionEnabled(threadId)
  const sawWorking = useRef(false)
  const considered = useRef(new Set<string>())
  useEffect(() => {
    if (working) {
      sawWorking.current = true
    }
  }, [working])
  useEffect(() => {
    if (!threadId || !turnKey || !turnDiff || working || !enabled || turnDiff.files.length === 0) {
      return
    }
    const key = `${threadId}:${turnKey}`
    if (considered.current.has(key)) {
      return
    }
    const live = sawWorking.current
    const recent = turnEndedAt !== null && Date.now() - turnEndedAt < CATCH_UP_MS
    if (!live && !recent) {
      return
    }
    considered.current.add(key)
    sawWorking.current = false
    if (useSecondOpinionStore.getState().threads[threadId]?.reviews[turnKey]) {
      return
    }
    const hunks = secondOpinionTurnHunks(turnDiff)
    if (hunks.length === 0 || isTrivialSecondOpinionChange(hunks)) {
      return
    }
    void runReview({ threadId, turnKey, workerAgent, hunks })
  }, [enabled, threadId, turnDiff, turnEndedAt, turnKey, workerAgent, working])
}
