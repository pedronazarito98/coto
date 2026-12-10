import type { NativeChatEditFile } from '../native-chat/tools/native-chat-edit-model'
import type { SecondOpinionSeverity } from './second-opinion-types'

/** One contiguous region of a changed file; `lines` keep the shared edit-line model. */
export type DiffTourHunk = {
  id: string
  path: string
  oldPath: string | null
  changeKind: NativeChatEditFile['changeKind']
  lines: NativeChatEditFile['lines']
  lineNumbersKnown: boolean
  added: number
  removed: number
}

export type DiffTourStepKind = 'core' | 'callers' | 'tests' | 'noise' | 'other'

export const DIFF_TOUR_STEP_KINDS: readonly DiffTourStepKind[] = [
  'core',
  'callers',
  'tests',
  'other',
  'noise'
]

export type DiffTourStep = {
  id: string
  kind: DiffTourStepKind
  title: string
  explanation: string
  hunkIds: string[]
}

/** Extra findings pinned to a hunk by another reviewer; the tour shows them under that hunk. */
export type DiffTourAnnotation = {
  hunkId: string
  /** Who wrote it, shown as its label (an agent name, "Second opinion"). */
  source: string
  body: string
  tone?: 'info' | 'warning'
  /** Set on a second-opinion finding, which the reader can send to the agent or dismiss. */
  finding?: {
    id: string
    severity: SecondOpinionSeverity
    line: number | null
    sent: boolean
    /** A later turn changed the lines it points at. */
    outdated: boolean
  }
}

export type DiffTourPlan = {
  steps: DiffTourStep[]
  annotations: DiffTourAnnotation[]
  /** 'agent' when an AI ordered the steps; 'heuristic' when paths alone did. */
  origin: 'agent' | 'heuristic'
  agentLabel?: string
}

/** What the model sees of a hunk: enough to group it, never the whole file. */
export type DiffTourPromptHunk = Pick<DiffTourHunk, 'id' | 'path' | 'added' | 'removed'> & {
  patch: string
}

export type DiffTourGenerationRequest = {
  requestId: string
  hunks: DiffTourPromptHunk[]
  /** BCP 47 tag the explanations are written in. */
  language: string
}

export type DiffTourGenerationResult =
  | { status: 'generated'; rawOutput: string; agentLabel: string }
  | { status: 'failed'; reason: string }
  | { status: 'canceled' }
