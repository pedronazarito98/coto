import { Fragment } from 'react'
import { MessageSquarePlus, SquareSplitVertical } from 'lucide-react'
import { ShortcutKeyCombo } from '@/components/ui/ShortcutKeyCombo'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { useShortcutKeyComboDetails } from '@/lib/keyboard/useShortcutLabel'
import { agentForksConversations } from '../../../../../../shared/agent-launch/startup/agent-resume-argv'
import type { NativeChatTabSession } from '../../../tab-bar/session-actions/tab-session-history-switch'
import { useDocumentDarkTheme } from '@/hooks/theme/use-document-dark-theme'
import { useStructuredChatPaneActions } from './use-structured-chat-pane-actions'
import { NativeChatResumeInCliButton } from './NativeChatResumeInCliButton'
import { useBotForChatTab } from '../../../bots/bot-workspace'
import { BotHomeBanner } from '../../../bots/home-chat/BotHomeBanner'
import { botHomeOfSession, botSharePersonName } from '../../../../../../shared/bots/bot-home-of'
import { useSharedBotHostOf } from '@/runtime/hosts/shared-bot-hosts/shared-bot-host-catalog'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../../../shared/execution-host/execution-host'
import { isHostedBotChatTab } from '../../../../../../shared/bots/bot-home-tab'
import { hostlessChatsAreLocal } from '@/lib/workspace/ownership/recorded-workspace-owner'
import { useBotHomeRuleApplies } from '@/lib/bot-host-status'
import { NativeChatSettingsButton } from '../../appearance/NativeChatSettingsButton'
import { OpenSideBySideHeaderButton } from '../../../side-by-side/OpenSideBySideHeaderButton'
import type { NativeChatStructuredViewProps } from '../../native-chat-view-types'
import type { NativeChatHandOff } from './use-native-chat-hand-off'
import { nativeChatHeaderButtonStyle } from './native-chat-header-button-chrome'
import { NativeChatSessionTitle } from '../../session-view/NativeChatSessionTitle'
import { NativeChatSessionStatusPill } from '../../session-view/NativeChatSessionStatusPill'
import { NativeChatSessionPanelButton } from '../../session-view/NativeChatSessionPanelButton'
import type { NativeChatSessionViewState } from '../../session-view/native-chat-session-view-types'

const HEADER_STYLE: React.CSSProperties & Record<'--orca-pane-title-bg', string> = {
  '--orca-pane-title-bg': 'var(--chat-canvas)'
}

export type NativeChatHeaderHandOff = { open: () => void; disabled: boolean }

export function NativeChatPaneHeader({
  tabId,
  worktreeId,
  groupId,
  nativeChat,
  focused,
  colorScheme,
  handOff,
  session
}: {
  tabId: string
  worktreeId: string
  groupId: string
  nativeChat: NativeChatTabSession
  focused: boolean
  colorScheme: React.CSSProperties['colorScheme']
  handOff?: NativeChatHeaderHandOff
  /** The live chat's state; without it the pane keeps the chromeless title strip. */
  session?: NativeChatSessionViewState
}): React.JSX.Element {
  const t = useTranslate()
  const paneActions = useStructuredChatPaneActions(tabId, worktreeId, groupId)
  const tabHostId = useAppStore(
    (state) =>
      state.unifiedTabsByWorktree[worktreeId]?.find((entry) => entry.id === tabId)?.executionHostId
  )
  const bot = useBotForChatTab(worktreeId, tabHostId)
  // A bot's chats stay native chats.
  const onBotPage = bot !== null
  const homeRule = useBotHomeRuleApplies(bot)
  const hostedChat = useAppStore((state) => {
    const tab = state.unifiedTabsByWorktree[worktreeId]?.find((entry) => entry.id === tabId)
    return Boolean(
      state.workspaceSessionReady &&
      tab &&
      tab.entityId === nativeChat.sessionId &&
      isHostedBotChatTab(tab, bot, hostlessChatsAreLocal(state, worktreeId))
    )
  })
  const documentDark = useDocumentDarkTheme()
  const light = colorScheme ? colorScheme === 'light' : !documentDark
  const split = t('components.native-chat.splitRight', 'Split Right')
  const splitShortcutCombos = useShortcutKeyComboDetails('terminal.splitRight')
  const handOffLabel = t(
    'components.agentSessionContinuation.handOffToAnotherAgent',
    'Hand off to agent'
  )
  // Whose Home this chat is: on a shared agent the Home slot is the viewer's own.
  const homeOf = hostedChat && homeRule && bot ? botHomeOfSession(bot, nativeChat.sessionId) : null
  const sharedHost = useSharedBotHostOf(bot?.hostId ?? LOCAL_EXECUTION_HOST_ID)
  const homeNote =
    homeOf === null || !bot
      ? undefined
      : homeOf !== 'owner'
        ? t('bots.chats.personHome', '{{name}}’s Home', {
            name: botSharePersonName(bot, homeOf.accountId)
          })
        : sharedHost
          ? t('bots.share.sharedBy', 'Shared by {{name}}', { name: sharedHost.ownerName })
          : undefined
  const homeBot = homeOf !== null ? bot : null
  // A bot's home chat keeps the chromeless strip its banner is drawn for.
  const chrome = homeBot || !session ? 'overlay' : 'header'
  const buttonStyle = nativeChatHeaderButtonStyle(chrome)
  const agentActions = (
    <>
      {handOff && focused ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant={buttonStyle.variant}
              size={buttonStyle.size}
              aria-label={handOffLabel}
              disabled={handOff.disabled}
              onClick={(event) => {
                event.stopPropagation()
                handOff.open()
              }}
            >
              <MessageSquarePlus className={buttonStyle.iconClassName} />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={4}>
            {handOffLabel}
          </TooltipContent>
        </Tooltip>
      ) : null}
      {!onBotPage && nativeChat.agent && agentForksConversations(nativeChat.agent) ? (
        <NativeChatResumeInCliButton
          tabId={tabId}
          worktreeId={worktreeId}
          nativeChat={nativeChat}
          chrome={chrome}
        />
      ) : null}
    </>
  )
  // Narrow panes drop these first: split and side by side live in menus too, and chat width has no room to act.
  const layoutActions = (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant={buttonStyle.variant}
            size={buttonStyle.size}
            aria-label={split}
            data-contextual-tour-target={focused ? 'chat-pane-split-target' : undefined}
            onClick={(event) => {
              event.stopPropagation()
              paneActions.onSplitRight()
            }}
          >
            <SquareSplitVertical className={buttonStyle.iconClassName} />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={4}>
          <span className="inline-flex items-center gap-1.5">
            <span>
              {split}
              {splitShortcutCombos.length > 0 ? ': ' : null}
            </span>
            {splitShortcutCombos.map((shortcut, index) => (
              <Fragment key={JSON.stringify([shortcut.keys, shortcut.doubleTap])}>
                {index > 0 ? <span>{', '}</span> : null}
                <ShortcutKeyCombo
                  keys={shortcut.keys}
                  doubleTap={shortcut.doubleTap}
                  className="gap-0.5"
                  keyCapClassName="min-w-0 border-background/30 bg-background/10 px-1 py-0 text-3xs text-background shadow-none"
                  separatorClassName="mx-0 text-3xs text-background/70"
                />
              </Fragment>
            ))}
          </span>
        </TooltipContent>
      </Tooltip>
      {onBotPage ? null : <OpenSideBySideHeaderButton workspaceId={worktreeId} chrome={chrome} />}
      <NativeChatSettingsButton chrome={chrome} />
    </>
  )
  if (chrome === 'header' && session) {
    return (
      <div
        className="z-20 flex h-14 shrink-0 items-center gap-3 border-b border-border px-5 @max-lg:gap-2 @max-lg:px-3"
        data-native-chat-session-header=""
        data-active-pane={focused ? '' : undefined}
      >
        <NativeChatSessionTitle tabId={tabId} worktreeId={worktreeId} session={session} />
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <NativeChatSessionStatusPill
            isWorking={session.isWorking}
            workingStartedAt={session.workingStartedAt}
            waiting={session.waiting}
          />
          <div className="flex items-center">
            {agentActions}
            <div className="flex items-center @max-lg:hidden">{layoutActions}</div>
          </div>
          <NativeChatSessionPanelButton />
        </div>
      </div>
    )
  }
  return (
    <div
      className="pane-title-bar z-20"
      data-chromeless=""
      data-active-pane={focused ? '' : undefined}
      data-pane-title-surface={light ? 'light' : 'dark'}
      style={HEADER_STYLE}
    >
      {homeBot ? (
        <BotHomeBanner bot={homeBot} note={homeNote} opensPage={sharedHost === null} />
      ) : null}
      <div className="pane-title-actions ml-auto flex shrink-0 items-center gap-0">
        {agentActions}
        {layoutActions}
      </div>
    </div>
  )
}

export function nativeChatPaneHeader(
  view: Pick<
    NativeChatStructuredViewProps,
    | 'tabId'
    | 'groupId'
    | 'sessionId'
    | 'agent'
    | 'isVisible'
    | 'isFocusedGroup'
    | 'contextMenuActions'
  > & { session?: NativeChatSessionViewState },
  worktreeId: string | null,
  colorScheme: React.CSSProperties['colorScheme'],
  handOff?: NativeChatHandOff
): React.JSX.Element | null {
  return view.isVisible && worktreeId && view.groupId && !view.contextMenuActions ? (
    <NativeChatPaneHeader
      tabId={view.tabId}
      worktreeId={worktreeId}
      groupId={view.groupId}
      nativeChat={{ sessionId: view.sessionId, agent: view.agent }}
      focused={view.isFocusedGroup}
      colorScheme={colorScheme}
      handOff={
        handOff?.available
          ? { open: handOff.open, disabled: handOff.preparing || handOff.dialog !== null }
          : undefined
      }
      session={view.session}
    />
  ) : null
}
