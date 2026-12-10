import type { TuiAgent } from '../agent-launch/catalog/tui-agent'
import type { DiffTourPromptHunk } from './diff-tour-types'

export type SecondOpinionSeverity = 'P1' | 'P2' | 'P3'

export const SECOND_OPINION_SEVERITIES: readonly SecondOpinionSeverity[] = ['P1', 'P2', 'P3']

/** One problem another agent found in a turn's change, pinned to a tour hunk. */
export type SecondOpinionFinding = {
  id: string
  hunkId: string
  path: string
  /** The line in the changed file, when the reviewer named one inside the hunk. */
  line: number | null
  severity: SecondOpinionSeverity
  body: string
}

/** The lines one hunk changed in a file; null when the turn's edit carried no positions. */
export type SecondOpinionTouchedRange = {
  path: string
  oldPath: string | null
  lines: [first: number, last: number] | null
}

/** 'auto' picks a tool-free agent other than the one that did the work. */
export type SecondOpinionReviewerChoice = 'auto' | TuiAgent

export type SecondOpinionGenerationRequest = {
  requestId: string
  hunks: DiffTourPromptHunk[]
  language: string
  /** The agent that made the change, so 'auto' can pick a different reviewer. */
  workerAgent: string
}

export type SecondOpinionGenerationResult =
  | { status: 'generated'; rawOutput: string; reviewerLabel: string }
  | { status: 'failed'; reason: string }
  | { status: 'canceled' }
