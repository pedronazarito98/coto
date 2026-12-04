import { useEffect, useMemo, useState } from 'react'
import { LayoutGrid } from 'lucide-react'
import {
  dashboardCardDisplayState,
  type DashboardCard,
  type DashboardRevealAgentArgs
} from '../../../../shared/agent-status/presentation/dashboard-snapshot'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { RailPage } from '@/components/rail-page/RailPage'
import { RailPageHeader } from '@/components/rail-page/RailPageHeader'
import { AgentTypeIcon } from '@/components/agent/icons/agent-type-icon'
import { AgentStateDot } from '@/components/agent/status/AgentStateDot'
import { useLiveDashboardSnapshot } from '../dashboard/snapshot/useLiveDashboardSnapshot'
import { AgentTerminalFrame } from '../dashboard/terminal-preview/AgentTerminalDialog'
import { revealDashboardAgent } from '../dashboard/navigation/reveal-dashboard-agent'
import {
  SESSION_GRID_MAX_TILES,
  resolveSessionGridTiles,
  sessionGridTemplate
} from './session-grid-selection'

// Pins outlive the page so coming back shows the same wall.
let savedPins: string[] = []

function rememberPins(next: string[]): void {
  savedPins = next
}

function revealAndLeave(args: DashboardRevealAgentArgs): void {
  revealDashboardAgent(args)
  const state = useAppStore.getState()
  if (state.activeView === 'session-grid') {
    state.setActiveView('terminal')
  }
}

function SessionPickerRow({
  card,
  pinned,
  disabled,
  onToggle
}: {
  card: DashboardCard
  pinned: boolean
  disabled: boolean
  onToggle: () => void
}): React.JSX.Element {
  return (
    <li>
      <button
        type="button"
        aria-pressed={pinned}
        disabled={disabled}
        onClick={onToggle}
        className={cn(
          'flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left transition-colors disabled:opacity-50',
          pinned ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60'
        )}
      >
        <span className="mt-0.5 inline-flex shrink-0">
          <AgentTypeIcon agentType={card.agentType} size={13} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-medium">{card.worktreeName}</span>
            <AgentStateDot state={dashboardCardDisplayState(card)} />
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {card.task || card.repoName}
          </span>
        </span>
      </button>
    </li>
  )
}

export default function SessionGridPage(): React.JSX.Element {
  const t = useTranslate()
  const closePage = useAppStore((state) => state.closeSessionGridPage)
  const snapshot = useLiveDashboardSnapshot()
  const [pins, setPinsState] = useState<string[]>(savedPins)
  const setPins = (next: string[]): void => {
    rememberPins(next)
    setPinsState(next)
  }
  const cards = useMemo(
    () => [...snapshot.cards].sort((a, b) => b.stateChangedAt - a.stateChangedAt),
    [snapshot.cards]
  )
  const tiles = resolveSessionGridTiles(pins, cards)
  const tileKeys = tiles.map((card) => card.paneKey)
  const full = tiles.length >= SESSION_GRID_MAX_TILES

  const toggle = (paneKey: string): void => {
    setPins(
      tileKeys.includes(paneKey)
        ? tileKeys.filter((key) => key !== paneKey)
        : [...tileKeys, paneKey]
    )
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      const target = event.target
      if (
        event.key !== 'Escape' ||
        event.defaultPrevented ||
        (target instanceof HTMLElement &&
          (target.closest('.xterm') || target.closest('[role="dialog"]')))
      ) {
        return
      }
      event.preventDefault()
      closePage()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [closePage])

  return (
    <RailPage as="main" tabIndex={-1} className="outline-none">
      <RailPageHeader
        title={t('auto.components.sessionGrid.title', 'Side by side')}
        count={cards.length}
        meta={t(
          'auto.components.sessionGrid.hint',
          'Pick up to {{count}} sessions to watch at once',
          {
            count: SESSION_GRID_MAX_TILES
          }
        )}
      />
      <div className="flex min-h-0 flex-1">
        <aside className="flex w-64 shrink-0 flex-col border-r border-border">
          {cards.length === 0 ? (
            <p className="p-4 text-xs leading-5 text-muted-foreground">
              {t(
                'auto.components.sessionGrid.noAgents',
                'No agents running. Start one in any workspace and it shows up here.'
              )}
            </p>
          ) : (
            <ul className="scrollbar-sleek flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto p-2">
              {cards.map((card) => {
                const pinned = tileKeys.includes(card.paneKey)
                return (
                  <SessionPickerRow
                    key={card.paneKey}
                    card={card}
                    pinned={pinned}
                    disabled={!pinned && full}
                    onToggle={() => toggle(card.paneKey)}
                  />
                )
              })}
            </ul>
          )}
        </aside>
        {tiles.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <LayoutGrid className="size-8 text-muted-foreground" />
            <p className="max-w-sm text-xs leading-5 text-muted-foreground">
              {t(
                'auto.components.sessionGrid.empty',
                'Choose sessions on the left to follow them side by side. You can type into each one.'
              )}
            </p>
          </div>
        ) : (
          <div
            className={cn(
              'grid min-h-0 min-w-0 flex-1 gap-2 p-2',
              sessionGridTemplate(tiles.length)
            )}
          >
            {tiles.map((card) => (
              <section
                key={card.paneKey}
                aria-label={card.worktreeName}
                className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground"
              >
                <AgentTerminalFrame
                  card={card}
                  title={
                    <h2 className="min-w-0 truncate text-[12px] font-semibold">
                      {card.worktreeName}
                    </h2>
                  }
                  previewClassName="h-auto min-h-0 flex-1"
                  onOpenChange={(open) => !open && toggle(card.paneKey)}
                  onReveal={revealAndLeave}
                />
              </section>
            ))}
          </div>
        )}
      </div>
    </RailPage>
  )
}
