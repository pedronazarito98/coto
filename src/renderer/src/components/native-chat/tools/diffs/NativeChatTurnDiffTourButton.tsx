import { useContext, useMemo, useState } from 'react'
import { Route } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStateValue } from '@/store/retained-views/app-state-view'
import { DiffTourSheet } from '../../../diff-tour/DiffTourSheet'
import { NativeChatViewTabContext } from '../../pane/ownership/native-chat-view-memory'
import { useNativeChatFileOpen } from '../../links/actions/native-chat-link-click-context'
import { diffTourEditFileFromTurnFile } from '../../../../../../shared/diff-tour/diff-tour-hunks'
import type { NativeChatTurnDiff } from '../../../../../../shared/native-chat/tools/native-chat-turn-diffs'

/** Opens a guided review of what this turn changed; its notes go back to this chat's agent. */
export function NativeChatTurnDiffTourButton({
  diff
}: {
  diff: NativeChatTurnDiff
}): React.JSX.Element | null {
  const t = useTranslate()
  const [open, setOpen] = useState(false)
  const viewTab = useContext(NativeChatViewTabContext)
  const worktreePath = useNativeChatFileOpen()?.worktreePath ?? null
  const chatSessionId = useAppStateValue((state) => {
    if (!viewTab) {
      return null
    }
    const tab = state.unifiedTabsByWorktree[viewTab.worktreeId]?.find(
      (candidate) => candidate.id === viewTab.tabId
    )
    return tab?.contentType === 'agent-session' ? tab.entityId : null
  })
  // Patches resolve only once the tour opens, like the rollup's own cards.
  const files = useMemo(
    () => (open ? diff.files.map(diffTourEditFileFromTurnFile) : null),
    [diff.files, open]
  )
  if (!viewTab) {
    return null
  }
  return (
    <>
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
      />
    </>
  )
}
