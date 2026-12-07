import { useCallback, useEffect, useRef } from 'react'
import { useAppStore } from '@/store'
import { cn } from '@/lib/class-names'
import { HOME_CARD_CLASS } from './home-card'
import type { ComposerModalData } from '../new-workspace/composer/composer-modal-data'
import { NewWorkspaceComposerBody } from '../new-workspace/composer/NewWorkspaceComposerModal'
import { getWorkspaceComposerInitialFocusTarget } from '@/lib/workspace/creation/workspace-composer-initial-focus'

const NO_REQUEST: ComposerModalData = {}

function closeComposerRequest(): void {
  const state = useAppStore.getState()
  if (state.activeModal === 'new-workspace-composer') {
    state.closeModal()
  }
}

/** The new-session composer, inline on Home. A "new session" request (Cmd+N, a task's Start) prefills and focuses it. */
export function HomeComposer(): React.JSX.Element {
  const request = useAppStore((s) =>
    s.activeModal === 'new-workspace-composer'
      ? ((s.modalData as ComposerModalData | undefined) ?? NO_REQUEST)
      : null
  )
  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (request && rootRef.current) {
      getWorkspaceComposerInitialFocusTarget(rootRef.current)?.focus({ preventScroll: true })
    }
  }, [request])

  // Leaving Home ends the request so other modals and shortcuts are not held behind it.
  useEffect(() => closeComposerRequest, [])

  const isSubmissionCancelled = useCallback(() => false, [])

  return (
    <section ref={rootRef} className={cn(HOME_CARD_CLASS, 'flex flex-col gap-3 py-4 px-2')}>
      <NewWorkspaceComposerBody
        // A request remounts the form with its prefill.
        key={request ? 'request' : 'home'}
        modalData={request ?? NO_REQUEST}
        onClose={closeComposerRequest}
        isSubmissionCancelled={isSubmissionCancelled}
        active
      />
    </section>
  )
}
