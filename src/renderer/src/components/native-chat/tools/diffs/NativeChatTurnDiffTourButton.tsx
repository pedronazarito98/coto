import { useContext, useMemo, useState } from 'react'
import { Route } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { DiffTourSheet } from '../../../diff-tour/DiffTourSheet'
import { SecondOpinionSummary } from '../../../diff-tour/second-opinion/SecondOpinionSummary'
import { NativeChatViewTabContext } from '../../pane/ownership/native-chat-view-memory'
import { useNativeChatFileOpen } from '../../links/actions/native-chat-link-click-context'
import { useNativeChatTabSessionId } from './use-native-chat-tab-session-id'
import { diffTourEditFileFromTurnFile } from '../../../../../../shared/diff-tour/diff-tour-hunks'
import type { NativeChatTurnDiff } from '../../../../../../shared/native-chat/tools/native-chat-turn-diffs'

/** Opens a guided review of what this turn changed; its notes go back to this chat's agent. */
export function NativeChatTurnDiffTourButton({
  diff,
  turnKey
}: {
  diff: NativeChatTurnDiff
  turnKey?: string
}): React.JSX.Element | null {
  const t = useTranslate()
  const [open, setOpen] = useState(false)
  const viewTab = useContext(NativeChatViewTabContext)
  const worktreePath = useNativeChatFileOpen()?.worktreePath ?? null
  const chatSessionId = useNativeChatTabSessionId()
  // Patches resolve only once the tour opens, like the rollup's own cards.
  const files = useMemo(
    () => (open ? diff.files.map(diffTourEditFileFromTurnFile) : null),
    [diff.files, open]
  )
  if (!viewTab) {
    return null
  }
  const secondOpinion = chatSessionId && turnKey ? { threadId: chatSessionId, turnKey } : null
  return (
    <>
      {secondOpinion ? (
        <SecondOpinionSummary {...secondOpinion} onOpen={() => setOpen(true)} />
      ) : null}
      {/* Negative margin keeps the header one text line tall, like its Hide button. */}
      <Button variant="ghost" size="xs" className="-my-1 shrink-0" onClick={() => setOpen(true)}>
        <Route aria-hidden />
        {t('components.diffTour.open', 'Review with tour')}
      </Button>
      <DiffTourSheet
        open={open}
        onOpenChange={setOpen}
        files={files}
        worktreeId={viewTab.worktreeId}
        worktreePath={worktreePath}
        commentSource="selection"
        chatSessionId={chatSessionId}
        secondOpinion={secondOpinion}
      />
    </>
  )
}
