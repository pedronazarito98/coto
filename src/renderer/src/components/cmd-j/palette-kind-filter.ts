import { useMemo } from 'react'
import { isEditorTabContentType } from '@/store/slices/editor/tabs/editor-tab-content-type'
import type { PaletteListEntry } from '../worktree-jump/worktree-jump-palette-model'

export const PALETTE_KINDS = ['all', 'sessions', 'worktrees', 'files', 'tasks', 'actions'] as const

export type PaletteKind = (typeof PALETTE_KINDS)[number]

type RowEntry = Exclude<PaletteListEntry, { type: 'section-header' } | { type: 'hint' }>

/** Bots and their scope rows only show under "all": no chip claims them. */
function paletteEntryKind(entry: RowEntry): PaletteKind | null {
  switch (entry.type) {
    case 'workspace-tab':
      return isEditorTabContentType(entry.result.contentType) ? 'files' : 'sessions'
    case 'browser-page':
    case 'simulator-tab':
      return 'sessions'
    case 'worktree':
    case 'project-target':
      return 'worktrees'
    case 'task':
      return 'tasks'
    case 'quick-action':
    case 'settings':
      return 'actions'
    case 'extra':
    case 'bot-scope-action':
    case 'create-worktree':
      return null
  }
}

/** Keeps a section's header and "more" hint only while one of its rows survives the kind. */
export function filterPaletteEntriesByKind(
  entries: readonly PaletteListEntry[],
  kind: PaletteKind
): PaletteListEntry[] {
  if (kind === 'all') {
    return [...entries]
  }
  const kept: PaletteListEntry[] = []
  let section: PaletteListEntry[] = []
  let sectionHasRow = false
  const flush = (): void => {
    if (sectionHasRow) {
      kept.push(...section)
    }
    section = []
    sectionHasRow = false
  }
  for (const entry of entries) {
    if (entry.type === 'section-header') {
      flush()
      section.push(entry)
    } else if (entry.type === 'hint') {
      section.push(entry)
    } else if (entry.type === 'create-worktree') {
      // Create trails the last section without belonging to it.
      flush()
      if (kind === 'worktrees') {
        kept.push(entry)
      }
    } else if (paletteEntryKind(entry) === kind) {
      section.push(entry)
      sectionHasRow = true
    }
  }
  flush()
  return kept
}

type PaletteList = { listEntries: PaletteListEntry[]; defaultSelectionStart: number }

/** A narrowed list starts its default selection at the top. */
export function useKindNarrowedPaletteList(built: PaletteList, kind: PaletteKind): PaletteList {
  return useMemo(
    () =>
      kind === 'all'
        ? built
        : {
            listEntries: filterPaletteEntriesByKind(built.listEntries, kind),
            defaultSelectionStart: 0
          },
    [built, kind]
  )
}

export function cyclePaletteKind(kind: PaletteKind, step: 1 | -1): PaletteKind {
  const index = PALETTE_KINDS.indexOf(kind)
  return PALETTE_KINDS[(index + step + PALETTE_KINDS.length) % PALETTE_KINDS.length]
}
