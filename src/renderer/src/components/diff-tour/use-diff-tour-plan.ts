import { useEffect, useMemo, useState } from 'react'
import { i18n } from '@/i18n/i18n'
import { createNonSecureContextUuid } from '../../../../shared/identifiers/non-secure-context-uuid'
import {
  diffTourHunksFromEditFile,
  diffTourPromptHunks
} from '../../../../shared/diff-tour/diff-tour-hunks'
import {
  heuristicDiffTourPlan,
  parseDiffTourPlan
} from '../../../../shared/diff-tour/diff-tour-plan'
import type { DiffTourHunk, DiffTourPlan } from '../../../../shared/diff-tour/diff-tour-types'
import type { NativeChatEditFile } from '../../../../shared/native-chat/tools/native-chat-edit-model'

export type DiffTourPlanState =
  | { status: 'loading-diff' }
  | { status: 'planning'; hunks: DiffTourHunk[] }
  | {
      status: 'ready'
      hunks: DiffTourHunk[]
      plan: DiffTourPlan
      /** Set when an agent was asked but its order isn't used; the agent's error when it gave one. */
      fallbackReason?: string
    }

/** Hunks of `files` and the reading order for them; null `files` means the diff is still loading. */
export function useDiffTourPlan(files: readonly NativeChatEditFile[] | null): DiffTourPlanState {
  const hunks = useMemo(() => (files ? files.flatMap(diffTourHunksFromEditFile) : null), [files])
  const [result, setResult] = useState<{
    hunks: DiffTourHunk[]
    plan: DiffTourPlan
    fallbackReason?: string
  } | null>(null)

  useEffect(() => {
    if (!hunks) {
      return
    }
    const api = window.api.diffTour
    if (!api || hunks.length === 0) {
      setResult({ hunks, plan: heuristicDiffTourPlan(hunks) })
      return
    }
    let current = true
    const requestId = createNonSecureContextUuid()
    void api
      .generatePlan({ requestId, hunks: diffTourPromptHunks(hunks), language: i18n.language })
      .then((generated) => {
        if (!current) {
          return
        }
        const plan =
          generated.status === 'generated'
            ? parseDiffTourPlan(generated.rawOutput, hunks, generated.agentLabel)
            : null
        setResult(
          plan
            ? { hunks, plan }
            : {
                hunks,
                plan: heuristicDiffTourPlan(hunks),
                // Empty when the agent answered but its steps couldn't be read.
                fallbackReason: generated.status === 'failed' ? generated.reason : ''
              }
        )
      })
      .catch((error: unknown) => {
        if (current) {
          setResult({
            hunks,
            plan: heuristicDiffTourPlan(hunks),
            fallbackReason: error instanceof Error ? error.message : String(error)
          })
        }
      })
    return () => {
      current = false
      void api.cancel(requestId)
    }
  }, [hunks])

  if (!hunks) {
    return { status: 'loading-diff' }
  }
  if (!result || result.hunks !== hunks) {
    return { status: 'planning', hunks }
  }
  return { status: 'ready', ...result }
}
