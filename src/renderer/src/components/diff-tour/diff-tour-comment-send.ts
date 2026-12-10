import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store'
import { selectDiffCommentView } from '@/store/slices/diff-comments/diff-comment-owner'
import type { WorkspaceCopySource } from '@/lib/workspace/ownership/workspace-copy-owner'
import { sendMessageToAgent } from '@/lib/agent-session/messaging/agent-message-send'
import { activeAgentNotesSendFailureMessage } from '@/lib/agent-session/messaging/terminal/active-agent-note-send-result'
import {
  formatDiffComment,
  quoteMarkdownNoteExcerpt
} from '../../../../shared/file-review/diff-comments-format'
import type { DiffComment } from '../../../../shared/file-review/diff-comment-types'
import type { DiffTourCommentRange } from './DiffTourHunkView'

export type DiffTourCommentTarget = {
  worktreeId: string | null
  /** Which copy of the workspace the note is saved on, as the diff view that opened the tour reads it. */
  commentSource: WorkspaceCopySource
  /** The chat the tour came from; its agent gets each note right away. */
  chatSessionId: string | null
}

function diffTourNotePrompt(
  comment: DiffComment,
  note: { range: DiffTourCommentRange; excerpt: string }
): string {
  const text = formatDiffComment(comment)
  // A chat edit's lines carry no file positions; the changed lines locate the note instead.
  return note.range.lineNumber === 0 && note.excerpt
    ? `${text}\nHunk:\n${quoteMarkdownNoteExcerpt(note.excerpt)}`
    : text
}

/** 'sent' reached the chat's agent; 'saved' waits in the notes list; null kept nothing. */
export type DiffTourCommentOutcome = 'sent' | 'saved' | null

/**
 * Saves the note with the workspace's diff notes, then hands it to the tour's chat. Without a chat the
 * note waits in the notes list for the usual Send.
 */
export async function submitDiffTourComment(
  target: DiffTourCommentTarget,
  note: { filePath: string; range: DiffTourCommentRange; body: string; excerpt: string }
): Promise<DiffTourCommentOutcome> {
  const { worktreeId, chatSessionId } = target
  if (!worktreeId) {
    return null
  }
  const state = useAppStore.getState()
  const owner = selectDiffCommentView(state, worktreeId, target.commentSource).owner
  const input: Omit<DiffComment, 'id' | 'createdAt'> = {
    worktreeId,
    filePath: note.filePath,
    source: 'diff',
    startLine: note.range.startLine,
    lineNumber: note.range.lineNumber,
    body: note.body,
    side: 'modified'
  }
  const saved = owner ? await state.addDiffComment(owner, input) : null
  if (!chatSessionId) {
    if (saved) {
      toast.success(translate('components.diffTour.noteSaved', 'Note added to this diff’s notes'))
    } else {
      toast.error(
        translate('auto.components.editor.diffCommentSaveFailed', 'Failed to save comment')
      )
    }
    return saved ? 'saved' : null
  }
  const result = await sendMessageToAgent({
    worktreeId,
    target: { kind: 'structured-session', sessionId: chatSessionId },
    prompt: diffTourNotePrompt(saved ?? { ...input, id: 'diff-tour', createdAt: Date.now() }, note)
  })
  if (result.status === 'sent') {
    if (saved && owner) {
      void useAppStore.getState().clearDeliveredDiffComments(owner, [saved])
    }
    toast.success(translate('components.diffTour.noteSent', 'Note sent to the agent'))
    return 'sent'
  }
  toast.error(
    activeAgentNotesSendFailureMessage(result.status, { explicitTarget: true, code: result.code })
  )
  // A saved note stays in the notes list, where it can be sent again.
  return saved ? 'saved' : null
}
