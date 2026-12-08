import { Folder, GitBranch } from 'lucide-react'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { workspaceTabs } from '@/lib/agent-session/tab-identity/structured-chat-tab-index'
import { useStructuredChatTabNames } from '@/runtime/native-chat/naming/structured-chat-name-observation'
import { projectedStructuredChatTabName } from '@/runtime/native-chat/naming/structured-chat-tab-name'
import { useNativeChatSessionWorkspace } from './use-native-chat-session-workspace'
import type { NativeChatSessionViewState } from './native-chat-session-view-types'

/** The header's left side: the chat's name, its checkout pill and one line of context. */
export function NativeChatSessionTitle({
  tabId,
  worktreeId,
  session
}: {
  tabId: string
  worktreeId: string
  session: NativeChatSessionViewState
}): React.JSX.Element {
  const t = useTranslate()
  const names = useStructuredChatTabNames()
  const tab = useAppStore((state) =>
    workspaceTabs(state.unifiedTabsByWorktree, worktreeId)?.find((entry) => entry.id === tabId)
  )
  const workspace = useNativeChatSessionWorkspace(tabId, session.transport)
  const title = tab ? projectedStructuredChatTabName(tab, names) : session.agentLabel
  const folder = workspace.kind === 'folder'
  const pill = folder ? workspace.checkout : (workspace.branchLabel ?? workspace.checkout)
  const subagents = session.subagentRoster.size
  const details = [
    session.agentLabel,
    folder || workspace.checkout === workspace.branchLabel ? null : workspace.checkout,
    subagents > 0
      ? t('auto.components.sessionView.subagentCount', '{{count}} subagents', {
          count: subagents,
          defaultValue_one: '{{count}} subagent'
        })
      : null
  ].filter((part): part is string => Boolean(part))
  const PillIcon = folder ? Folder : GitBranch
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <h1 className="min-w-0 truncate text-sm font-semibold text-chat-foreground-strong">
          {title}
        </h1>
        {pill ? (
          <span
            className="inline-flex h-5.5 min-w-0 shrink-[4] items-center gap-1.5 rounded-full bg-muted px-2 text-2xs text-muted-foreground"
            title={workspace.path}
          >
            <PillIcon className="size-3 shrink-0" aria-hidden />
            <span className={folder ? 'truncate' : 'truncate font-mono'}>{pill}</span>
          </span>
        ) : null}
      </div>
      <div className="min-w-0 truncate text-xs text-chat-foreground-faint">
        {details.join(' · ')}
      </div>
    </div>
  )
}
