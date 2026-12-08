import type { NativeChatStructuredViewProps } from '../native-chat-view-types'
import { NativeChatSessionDetails } from './NativeChatSessionDetails'
import type { NativeChatSessionViewState } from './native-chat-session-view-types'

/** Below the header: the conversation column, with the session's details column beside it. */
export function NativeChatSessionBody({
  details,
  children
}: {
  details: React.ReactNode
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="flex min-h-0 flex-1">
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
      {details}
    </div>
  )
}

/** The details column, where the session header shows and the chat is not a bot's page. */
export function nativeChatSessionDetails(
  view: Pick<
    NativeChatStructuredViewProps,
    'tabId' | 'groupId' | 'isVisible' | 'contextMenuActions'
  >,
  worktreeId: string | null | undefined,
  pageBot: unknown,
  session: NativeChatSessionViewState
): React.JSX.Element | null {
  return view.isVisible && worktreeId && view.groupId && !view.contextMenuActions && !pageBot ? (
    <NativeChatSessionDetails tabId={view.tabId} groupId={view.groupId} session={session} />
  ) : null
}
