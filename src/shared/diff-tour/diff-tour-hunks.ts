import { editLinesFromContents } from '../native-chat/tools/native-chat-edit-lcs'
import {
  nativeChatTurnDiffEditFile,
  type NativeChatTurnDiffFile
} from '../native-chat/tools/native-chat-turn-diffs'
import { nativeChatEditFilePatchText } from '../native-chat/tools/native-chat-edit-cards'
import {
  finalizeEditFile,
  pushEditGap,
  type NativeChatEditFile,
  type NativeChatEditLine
} from '../native-chat/tools/native-chat-edit-model'
import { sliceAtCodeUnitLimit } from '../text/surrogate-safe-text-slice'
import type { DiffTourHunk, DiffTourPromptHunk } from './diff-tour-types'

const CONTEXT_LINES = 3
// A patch the model reads per hunk; the rest of a huge hunk adds cost, not ordering signal.
const PROMPT_PATCH_CHARS = 1_500
// Past this the prompt itself would be the bottleneck; later hunks still show, ordered by path.
export const DIFF_TOUR_PROMPT_HUNK_LIMIT = 120

export function diffTourEditFileFromContents(input: {
  path: string
  oldPath?: string | null
  changeKind: NativeChatEditFile['changeKind']
  originalContent: string
  modifiedContent: string
}): NativeChatEditFile {
  const { lines, truncated } = editLinesFromContents(input.originalContent, input.modifiedContent)
  return finalizeEditFile({
    path: input.path,
    oldPath: input.oldPath ?? null,
    changeKind: input.changeKind,
    lines,
    lineNumbersKnown: true,
    truncated
  })
}

/** One file's edits across a chat turn, in the order they were made; each edit is its own region. */
export function diffTourEditFileFromTurnFile(file: NativeChatTurnDiffFile): NativeChatEditFile {
  const patches = file.edits.flatMap((edit) => nativeChatTurnDiffEditFile(edit) ?? [])
  const lines: NativeChatEditFile['lines'] = []
  for (const patch of patches) {
    pushEditGap(lines)
    lines.push(...patch.lines)
  }
  return finalizeEditFile({
    path: file.path,
    oldPath: patches.find((patch) => patch.oldPath)?.oldPath ?? null,
    changeKind: file.deleted ? 'deleted' : (patches.at(-1)?.changeKind ?? 'edited'),
    lines,
    lineNumbersKnown: patches.length > 0 && patches.every((patch) => patch.lineNumbersKnown),
    truncated: file.truncated
  })
}

function hunkFromLines(
  file: NativeChatEditFile,
  index: number,
  lines: NativeChatEditLine[]
): DiffTourHunk {
  let added = 0
  let removed = 0
  for (const line of lines) {
    if (line.kind === 'add') {
      added += 1
    } else if (line.kind === 'del') {
      removed += 1
    }
  }
  return {
    id: `${file.path}#${index + 1}`,
    path: file.path,
    oldPath: file.oldPath,
    changeKind: file.changeKind,
    lines,
    lineNumbersKnown: file.lineNumbersKnown,
    added,
    removed
  }
}

function changeGroups(region: NativeChatEditLine[]): NativeChatEditLine[][] {
  const changes = region.flatMap((line, index) => (line.kind === 'context' ? [] : [index]))
  const groups: NativeChatEditLine[][] = []
  let first = 0
  for (let i = 1; i <= changes.length; i += 1) {
    const ends = i === changes.length || changes[i]! - changes[i - 1]! - 1 > CONTEXT_LINES * 2
    if (!ends) {
      continue
    }
    const start = Math.max(0, changes[first]! - CONTEXT_LINES)
    const end = Math.min(region.length, changes[i - 1]! + CONTEXT_LINES + 1)
    groups.push(region.slice(start, end))
    first = i
  }
  return groups
}

/** Splits a file's rows into reviewable hunks: at recorded gaps and at long unchanged runs. */
export function diffTourHunksFromEditFile(file: NativeChatEditFile): DiffTourHunk[] {
  const regions: NativeChatEditLine[][] = [[]]
  for (const line of file.lines) {
    if (line.kind === 'gap') {
      regions.push([])
    } else {
      regions.at(-1)!.push(line)
    }
  }
  const groups = regions.flatMap(changeGroups)
  // A rename, binary or empty-file change has no rows but is still part of the change.
  if (groups.length === 0) {
    return [hunkFromLines(file, 0, [])]
  }
  return groups.map((lines, index) => hunkFromLines(file, index, lines))
}

export function diffTourPromptHunks(hunks: readonly DiffTourHunk[]): DiffTourPromptHunk[] {
  return hunks.slice(0, DIFF_TOUR_PROMPT_HUNK_LIMIT).map((hunk) => ({
    id: hunk.id,
    path: hunk.path,
    added: hunk.added,
    removed: hunk.removed,
    patch: sliceAtCodeUnitLimit(nativeChatEditFilePatchText(hunk.lines), PROMPT_PATCH_CHARS)
  }))
}
