import { DIFF_TOUR_PROMPT_OPENING } from '../text-generation/text-task-prompt-openings'
import {
  DIFF_TOUR_STEP_KINDS,
  type DiffTourHunk,
  type DiffTourPlan,
  type DiffTourPromptHunk,
  type DiffTourStep,
  type DiffTourStepKind
} from './diff-tour-types'

const MAX_TITLE_CHARS = 80
const MAX_EXPLANATION_CHARS = 400

const LOCKFILE =
  /(^|\/)(pnpm-lock\.yaml|package-lock\.json|yarn\.lock|bun\.lockb?|Cargo\.lock|Gemfile\.lock|poetry\.lock|Pipfile\.lock|composer\.lock|go\.sum|uv\.lock)$/
const GENERATED = /(\.snap|\.min\.(js|css)|\.map)$/
const TEST_PATH =
  /(^|\/)(__tests__|__mocks__|tests?|spec|e2e)\/|\.(test|spec|e2e)\.[cm]?[jt]sx?$|_test\.(go|py|rb)$|(^|\/)test_[^/]+\.py$/
const DOC_PATH = /\.(md|mdx|txt|rst)$/i

function isWhitespaceOnly(hunk: DiffTourHunk): boolean {
  const squash = (kind: 'add' | 'del'): string =>
    hunk.lines
      .filter((line) => line.kind === kind)
      .map((line) => line.text.replace(/\s+/g, ''))
      .join('')
  return hunk.added + hunk.removed > 0 && squash('add') === squash('del')
}

/** The step a hunk falls in when only its path and rows are known. */
export function heuristicDiffTourKind(hunk: DiffTourHunk): DiffTourStepKind {
  if (LOCKFILE.test(hunk.path) || GENERATED.test(hunk.path) || isWhitespaceOnly(hunk)) {
    return 'noise'
  }
  if (TEST_PATH.test(hunk.path)) {
    return 'tests'
  }
  return DOC_PATH.test(hunk.path) ? 'other' : 'core'
}

function kindStep(kind: DiffTourStepKind, hunkIds: string[]): DiffTourStep {
  // Empty copy: the UI names and explains a step by its kind.
  return { id: `step-${kind}`, kind, title: '', explanation: '', hunkIds }
}

export function heuristicDiffTourPlan(hunks: readonly DiffTourHunk[]): DiffTourPlan {
  const byKind = new Map<DiffTourStepKind, string[]>()
  for (const hunk of hunks) {
    const kind = heuristicDiffTourKind(hunk)
    byKind.set(kind, [...(byKind.get(kind) ?? []), hunk.id])
  }
  return {
    steps: DIFF_TOUR_STEP_KINDS.flatMap((kind) => {
      const ids = byKind.get(kind)
      return ids ? [kindStep(kind, ids)] : []
    }),
    annotations: [],
    origin: 'heuristic'
  }
}

export function buildDiffTourPrompt(
  hunks: readonly DiffTourPromptHunk[],
  language: string
): string {
  const listing = hunks
    .map((hunk) => `### ${hunk.id} (${hunk.path}, +${hunk.added} -${hunk.removed})\n${hunk.patch}`)
    .join('\n\n')
  return `${DIFF_TOUR_PROMPT_OPENING}
A reviewer will read the change below one step at a time. Group its hunks into 2 to 7 steps, in the order a reviewer should read them:
1. "core": the heart of the change, where to start.
2. "callers": code that uses or wires up the core change.
3. "tests": tests and fixtures.
4. "other": docs, config and anything else worth a look.
5. "noise": formatting-only edits, lockfiles, generated files.
Skip kinds that have no hunks; a kind may span several steps when that reads better.
For each step write a short title and an explanation of one or two sentences saying what changed and what to check. Write both in the language "${language}".
Put every hunk id in exactly one step. Do not edit files, run commands or use tools.
Output only JSON, with no code fence:
{"steps":[{"kind":"core","title":"...","explanation":"...","hunks":["<hunk id>"]}]}

Hunks:
${listing}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function extractJsonObject(raw: string): unknown {
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start === -1 || end <= start) {
    return null
  }
  try {
    return JSON.parse(raw.slice(start, end + 1))
  } catch {
    return null
  }
}

function clampText(value: unknown, max: number): string {
  if (typeof value !== 'string') {
    return ''
  }
  const text = value.replace(/\s+/g, ' ').trim()
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text
}

function isStepKind(value: unknown): value is DiffTourStepKind {
  return DIFF_TOUR_STEP_KINDS.some((kind) => kind === value)
}

/**
 * The agent's steps, kept to hunks that exist and placing each hunk once. Hunks the answer left out
 * join a step of their heuristic kind, so a partial answer never hides part of the change.
 * Returns null when the answer holds no usable step.
 */
export function parseDiffTourPlan(
  raw: string,
  hunks: readonly DiffTourHunk[],
  agentLabel?: string
): DiffTourPlan | null {
  const parsed = extractJsonObject(raw)
  const rawSteps = isRecord(parsed) && Array.isArray(parsed.steps) ? parsed.steps : null
  if (!rawSteps) {
    return null
  }
  const known = new Map(hunks.map((hunk) => [hunk.id, hunk]))
  const placed = new Set<string>()
  const steps: DiffTourStep[] = []
  for (const step of rawSteps) {
    if (!isRecord(step)) {
      continue
    }
    const ids = (Array.isArray(step.hunks) ? step.hunks : []).filter(
      (id): id is string => typeof id === 'string' && known.has(id) && !placed.has(id)
    )
    const unique = [...new Set(ids)]
    if (unique.length === 0) {
      continue
    }
    for (const id of unique) {
      placed.add(id)
    }
    steps.push({
      id: `step-${steps.length + 1}`,
      kind: isStepKind(step.kind) ? step.kind : 'other',
      title: clampText(step.title, MAX_TITLE_CHARS),
      explanation: clampText(step.explanation, MAX_EXPLANATION_CHARS),
      hunkIds: unique
    })
  }
  if (steps.length === 0) {
    return null
  }
  for (const hunk of hunks) {
    if (placed.has(hunk.id)) {
      continue
    }
    const kind = heuristicDiffTourKind(hunk)
    const home = steps.findLast((step) => step.kind === kind)
    if (home) {
      home.hunkIds.push(hunk.id)
    } else {
      steps.push({ ...kindStep(kind, [hunk.id]), id: `step-${steps.length + 1}` })
    }
  }
  // Noise reads last whatever order the answer gave it.
  const ordered = [
    ...steps.filter((step) => step.kind !== 'noise'),
    ...steps.filter((step) => step.kind === 'noise')
  ]
  return { steps: ordered, annotations: [], origin: 'agent', agentLabel }
}
