import {
  ArrowUp,
  Files,
  FileDiff,
  Folder,
  GitBranch,
  Globe,
  Laptop,
  Server,
  SquareTerminal
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { HomeRailCard } from '@/components/home/home-card'
import { usePublishedMachineName } from '@/components/machine-identity/use-published-machine-name'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import type { ActiveRightSidebarTab } from '../../../../../shared/ui-chrome/ui-chrome-types'
import {
  useNativeChatSessionWorkspace,
  useWorktreeChangeTotals,
  type WorktreeChangeTotals
} from './use-native-chat-session-workspace'
import { NativeChatSessionActivityCards } from './NativeChatSessionActivityCards'
import type { NativeChatSessionViewState } from './native-chat-session-view-types'

const ROW_CLASS = 'flex min-h-6.5 min-w-0 items-center gap-2 text-sm'
const LINK_ROW_CLASS =
  'flex h-7.5 w-full min-w-0 items-center gap-2 rounded-md px-2 text-left text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

function openPanelTab(tab: ActiveRightSidebarTab): void {
  const state = useAppStore.getState()
  state.setRightSidebarTab(tab)
  state.setRightSidebarOpen(true)
}

/** The session's right column: where it runs, what changed, shortcuts into the panel, its agents. */
export function NativeChatSessionDetails({
  tabId,
  groupId,
  session
}: {
  tabId: string
  groupId: string
  session: NativeChatSessionViewState
}): React.JSX.Element | null {
  const t = useTranslate()
  const panelOpen = useAppStore((state) => state.rightSidebarOpen)
  const workspace = useNativeChatSessionWorkspace(tabId, session.transport)
  const git = workspace.kind !== undefined && workspace.kind !== 'folder'
  const totals = useWorktreeChangeTotals(git ? workspace.worktreeId : undefined)
  if (panelOpen) {
    return null
  }
  return (
    <aside
      aria-label={t('auto.components.sessionView.details', 'Session details')}
      className="scrollbar-sleek hidden w-75 shrink-0 flex-col gap-3 overflow-y-auto border-l border-border p-4 @4xl:flex"
    >
      <HomeRailCard
        title={
          git
            ? t('auto.components.sessionView.worktree', 'Worktree')
            : t('auto.components.sessionView.folder', 'Folder')
        }
      >
        <MachineRow hostId={workspace.hostId} machine={workspace.machine} />
        {git && workspace.branchLabel ? (
          <div className={ROW_CLASS}>
            <GitBranch className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0 truncate font-mono text-xs">{workspace.branchLabel}</span>
          </div>
        ) : null}
        {!git && workspace.checkout ? (
          <div className={ROW_CLASS} title={workspace.path}>
            <Folder className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0 truncate">{workspace.checkout}</span>
          </div>
        ) : null}
        {git && totals ? <ChangesRow totals={totals} /> : null}
        {git ? (
          <div className="flex gap-1.5 pt-1">
            <Button
              type="button"
              variant="default"
              size="toolbar"
              onClick={() => openPanelTab('source-control')}
            >
              <ArrowUp className="size-3.5" aria-hidden />
              {t('auto.components.sessionView.commitAndPush', 'Commit & push…')}
            </Button>
          </div>
        ) : null}
      </HomeRailCard>
      <HomeRailCard title={t('auto.components.sessionView.openInPanel', 'Open in panel')}>
        <div className="-mx-1 flex flex-col">
          {git ? (
            <button
              type="button"
              className={LINK_ROW_CLASS}
              onClick={() => openPanelTab('source-control')}
            >
              <FileDiff className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              {t('auto.components.sessionView.changes', 'Changes')}
              {totals && totals.files > 0 ? (
                <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                  {totals.files}
                </span>
              ) : null}
            </button>
          ) : null}
          <button type="button" className={LINK_ROW_CLASS} onClick={() => openPanelTab('explorer')}>
            <Files className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            {t('auto.components.sessionView.files', 'Files')}
          </button>
          <button
            type="button"
            className={LINK_ROW_CLASS}
            onClick={() => void useAppStore.getState().openNewTerminalTabInActiveWorkspace(groupId)}
          >
            <SquareTerminal className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            {t('auto.components.sessionView.terminal', 'Terminal')}
          </button>
          <button
            type="button"
            className={LINK_ROW_CLASS}
            onClick={() => void useAppStore.getState().openNewBrowserTabInActiveWorkspace(groupId)}
          >
            <Globe className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            {t('auto.components.sessionView.browser', 'Browser')}
          </button>
        </div>
      </HomeRailCard>
      <NativeChatSessionActivityCards session={session} />
    </aside>
  )
}

function MachineRow({
  hostId,
  machine
}: {
  hostId: string | undefined
  machine: string | undefined
}): React.JSX.Element | null {
  const t = useTranslate()
  const local = hostId === 'local'
  const published = usePublishedMachineName(local ? (machine ?? '') : '')
  const name = local ? published : machine
  if (!hostId || !name) {
    return null
  }
  const Icon = local ? Laptop : Server
  return (
    <div className={ROW_CLASS}>
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 truncate">{name}</span>
      <span className="ml-auto shrink-0 text-xs text-muted-foreground">
        {local
          ? t('auto.components.sessionView.local', 'local')
          : t('auto.components.sessionView.remote', 'remote')}
      </span>
    </div>
  )
}

function ChangesRow({ totals }: { totals: WorktreeChangeTotals }): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className={ROW_CLASS}>
      <FileDiff className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 truncate">
        {t('auto.components.sessionView.changes', 'Changes')}{' '}
        <span className="text-muted-foreground">
          ·{' '}
          {t('auto.components.sessionView.fileCount', '{{count}} files', {
            count: totals.files,
            defaultValue_one: '{{count}} file'
          })}
        </span>
      </span>
      <span className="ml-auto shrink-0 font-mono text-xs tabular-nums">
        <span className="text-chat-diff-added">+{totals.added}</span>{' '}
        <span className="text-chat-diff-removed">−{totals.removed}</span>
      </span>
    </div>
  )
}
