import { useCallback, useState } from 'react'
import type { DiffSection } from '../../diff/sections/diff-section-types'
import { diffTourEditFileFromContents } from '../../../../../../shared/diff-tour/diff-tour-hunks'
import type { NativeChatEditFile } from '../../../../../../shared/native-chat/tools/native-chat-edit-model'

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
  ensureSectionLoaded
}: {
  sections: readonly DiffSection[]
  ensureSectionLoaded: (index: number) => void
}) {
  const [open, setOpen] = useState(false)
  // Taken once every read settled: later section updates (collapse, reload) would restart planning.
  const [files, setFiles] = useState<NativeChatEditFile[] | null>(null)
  const openTour = useCallback(() => {
    sections.forEach((_, index) => ensureSectionLoaded(index))
    setFiles(null)
    setOpen(true)
  }, [ensureSectionLoaded, sections])
  const settled = sections.every((section) => section.diffResult !== null || section.error)
  if (open && settled && files === null) {
    setFiles(sections.map(sectionEditFile))
  }
  return { open, setOpen, openTour, files }
}
