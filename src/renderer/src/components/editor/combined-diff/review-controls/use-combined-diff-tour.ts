import { useCallback, useEffect, useState } from 'react'
import type { DiffSection } from '../../diff/sections/diff-section-types'
import { diffTourEditFileFromContents } from '../../../../../../shared/diff-tour/diff-tour-hunks'
import type { NativeChatEditFile } from '../../../../../../shared/native-chat/tools/native-chat-edit-model'
import {
  hasDiffTourRequest,
  subscribeDiffTourRequests,
  takeDiffTourRequest
} from '../../../diff-tour/diff-tour-open-request'

function changeKind(status: string): NativeChatEditFile['changeKind'] {
  if (status === 'added' || status === 'untracked') {
    return 'added'
  }
  if (status === 'deleted') {
    return 'deleted'
  }
  return status === 'renamed' || status === 'copied' ? 'renamed' : 'edited'
}

function sectionEditFile(section: DiffSection): NativeChatEditFile {
  const text = section.diffResult?.kind === 'text'
  return diffTourEditFileFromContents({
    path: section.path,
    oldPath: section.oldPath ?? null,
    changeKind: changeKind(section.status),
    // A binary or failed read has nothing to read line by line; the file still gets a stop.
    originalContent: text ? section.originalContent : '',
    modifiedContent: text ? section.modifiedContent : ''
  })
}

/** The diff view's sections as tour files, loading every section once the tour opens. */
export function useCombinedDiffTour({
  sections,
  entryCount,
  ensureSectionLoaded,
  requestWorktreeId
}: {
  sections: readonly DiffSection[]
  /** Changes the view lists; sections are built from them after the first render. */
  entryCount: number
  ensureSectionLoaded: (index: number) => void
  /** The worktree whose Source Control tour request this view answers; null for commit diffs. */
  requestWorktreeId: string | null
}) {
  // A view Source Control just opened for the tour starts with it open.
  const [open, setOpen] = useState(
    () => requestWorktreeId !== null && hasDiffTourRequest(requestWorktreeId)
  )
  // Taken once every read settled: later section updates (collapse, reload) would restart planning.
  const [files, setFiles] = useState<NativeChatEditFile[] | null>(null)
  const openTour = useCallback(() => {
    setFiles(null)
    setOpen(true)
  }, [])

  useEffect(() => {
    if (requestWorktreeId === null) {
      return
    }
    if (open) {
      takeDiffTourRequest(requestWorktreeId)
    }
    // An already open view answers a later request.
    return subscribeDiffTourRequests(() => {
      if (takeDiffTourRequest(requestWorktreeId)) {
        openTour()
      }
    })
  }, [open, openTour, requestWorktreeId])

  const waiting = open && files === null
  useEffect(() => {
    if (waiting) {
      sections.forEach((section, index) => {
        if (section.diffResult === null && !section.error) {
          ensureSectionLoaded(index)
        }
      })
    }
  }, [ensureSectionLoaded, sections, waiting])

  const built = sections.length > 0 || entryCount === 0
  const settled = built && sections.every((section) => section.diffResult !== null || section.error)
  if (waiting && settled) {
    setFiles(sections.map(sectionEditFile))
  }
  return { open, setOpen, openTour, files }
}
