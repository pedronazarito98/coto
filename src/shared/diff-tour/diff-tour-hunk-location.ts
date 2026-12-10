import type { DiffTourHunk } from './diff-tour-types'

export type DiffTourLineRange = { startLine?: number; lineNumber: number }

/**
 * Where a hunk recorded without positions sits in the file as it is now: its new-side rows must
 * appear exactly once. Removed rows point at the line that now follows them. Null when unsure.
 */
export function locateDiffTourHunkRange(
  hunk: DiffTourHunk,
  content: string
): DiffTourLineRange | null {
  const newSide = hunk.lines.filter((line) => line.kind === 'context' || line.kind === 'add')
  if (newSide.length === 0 || !hunk.lines.some((line) => line.kind !== 'context')) {
    return null
  }
  const fileLines = content.split(/\r?\n/)
  let start = -1
  for (let i = 0; i + newSide.length <= fileLines.length; i += 1) {
    if (newSide.every((line, offset) => fileLines[i + offset] === line.text)) {
      if (start !== -1) {
        return null
      }
      start = i
    }
  }
  if (start === -1) {
    return null
  }
  const changed: number[] = []
  let next = start + 1
  for (const line of hunk.lines) {
    if (line.kind === 'del') {
      changed.push(Math.min(Math.max(next, 1), fileLines.length))
    } else if (line.kind === 'add') {
      changed.push(next)
      next += 1
    } else if (line.kind === 'context') {
      next += 1
    }
  }
  const first = Math.min(...changed)
  const last = Math.max(...changed)
  return first === last ? { lineNumber: last } : { startLine: first, lineNumber: last }
}
