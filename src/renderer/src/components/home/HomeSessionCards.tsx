import { useState } from 'react'
import { Folder, GitBranch, MessageCircleQuestion } from 'lucide-react'
import {
  dashboardCardDisplayState,
  type DashboardCard
} from '../../../../shared/agent-status/presentation/dashboard-snapshot'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { formatUiRelativeTime } from '@/i18n/relative-time-format'
import { cn } from '@/lib/class-names'
import { useAppStore } from '@/store'
import { useNow } from '@/lib/window-activity/use-now'
import { Button } from '@/components/ui/button'
import { AgentStateDot } from '@/components/agent/status/AgentStateDot'
import { AgentTypeIcon } from '@/components/agent/icons/agent-type-icon'
import { revealDashboardAgent } from '../dashboard/navigation/reveal-dashboard-agent'
import { HOME_CARD_CLASS, HomeEmptyNote, HomeSection } from './home-card'
import {
  HOME_SESSION_STATE_TEXT,
  homeSessionState,
  homeSessionStateLabel,
  homeSessionTitle,
  type HomeSessionState
} from './home-session-state'

function openSession(card: DashboardCard): void {
  revealDashboardAgent(card)
  const state = useAppStore.getState()
  if (state.activeView === 'home') {
    state.setActiveView('terminal')
  }
}

function SessionStateLine({ card, now }: { card: DashboardCard; now: number }): React.JSX.Element {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  const state = homeSessionState(card)
  const changedAt = card.stateChangedAt || card.startedAt
  return (
    <div className="flex items-center gap-2 text-xs">
      <span
        className={cn(
          'inline-flex items-center gap-1.5 font-medium',
          HOME_SESSION_STATE_TEXT[state]
        )}
      >
        <AgentStateDot state={dashboardCardDisplayState(card)} title={null} />
        {homeSessionStateLabel(state, t)}
      </span>
      {changedAt > 0 ? (
        <span className="ml-auto shrink-0 text-muted-foreground">
          {formatUiRelativeTime(changedAt - now, intlLocale)}
        </span>
      ) : null}
    </div>
  )
}

function WorkspaceLine({ card }: { card: DashboardCard }): React.JSX.Element {
  const folder = card.workspaceKind === 'folder'
  const Icon = folder ? Folder : GitBranch
  return (
    <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span className={cn('min-w-0 truncate', !folder && 'font-mono')}>{card.worktreeName}</span>
      {card.repoName && card.repoName !== card.worktreeName ? (
        <>
          <span className="shrink-0">·</span>
          <span className="min-w-0 truncate">{card.repoName}</span>
        </>
      ) : null}
    </div>
  )
}

function AttentionCard({ card, now }: { card: DashboardCard; now: number }): React.JSX.Element {
  const t = useTranslate()
  return (
    <article className="flex min-w-0 flex-col gap-2.5 rounded-xl border border-agent-question/25 bg-agent-question/5 p-4">
      <SessionStateLine card={card} now={now} />
      <h3 className="line-clamp-2 text-sm font-semibold">{homeSessionTitle(card)}</h3>
      <WorkspaceLine card={card} />
      {card.askSummary ? (
        <p className="flex gap-2 rounded-lg bg-background/70 px-3 py-2 text-[13px] leading-5">
          <MessageCircleQuestion
            className="mt-0.5 size-4 shrink-0 text-agent-question-text"
            aria-hidden
          />
          <span className="line-clamp-3 min-w-0">{card.askSummary}</span>
        </p>
      ) : null}
      <div className="mt-auto flex items-center gap-2 pt-1">
        <AgentTypeIcon agentType={card.agentType} size={14} />
        <Button size="sm" className="ml-auto" onClick={() => openSession(card)}>
          {t('auto.components.home.answer', 'Answer')}
        </Button>
      </div>
    </article>
  )
}

export function SessionCard({
  card,
  now,
  onOpen
}: {
  card: DashboardCard
  now: number
  onOpen?: () => void
}): React.JSX.Element {
  const preview = card.conversationName && card.task ? card.task : card.lastAgentMessage
  return (
    <button
      type="button"
      onClick={() => {
        onOpen?.()
        openSession(card)
      }}
      className={cn(
        HOME_CARD_CLASS,
        'flex min-w-0 flex-col gap-2.5 p-4 text-left transition-colors hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
      )}
    >
      <SessionStateLine card={card} now={now} />
      <span className="flex flex-col gap-1">
        <span className="line-clamp-2 text-sm font-semibold">{homeSessionTitle(card)}</span>
        {preview ? (
          <span className="line-clamp-2 text-xs text-muted-foreground">{preview}</span>
        ) : null}
      </span>
      <span className="mt-auto flex items-center gap-2 border-t border-border pt-2.5">
        <AgentTypeIcon agentType={card.agentType} size={13} />
        <WorkspaceLine card={card} />
        {card.review ? (
          <span className="ml-auto shrink-0 text-xs text-muted-foreground tabular-nums">
            #{card.review.number}
          </span>
        ) : null}
      </span>
    </button>
  )
}

const CARD_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-3'

export function HomeNeedsYou({ cards }: { cards: DashboardCard[] }): React.JSX.Element | null {
  const t = useTranslate()
  const now = useNow(60_000)
  if (cards.length === 0) {
    return null
  }
  return (
    <HomeSection title={t('auto.components.home.needsYou', 'Needs you')} count={cards.length}>
      <div className={CARD_GRID}>
        {cards.map((card) => (
          <AttentionCard key={card.paneKey} card={card} now={now} />
        ))}
      </div>
    </HomeSection>
  )
}

type SessionFilter = 'all' | 'working' | 'unread' | 'done'

const FILTER_STATES: Record<SessionFilter, HomeSessionState[] | null> = {
  all: null,
  working: ['working'],
  unread: ['unread'],
  done: ['done', 'idle', 'failed']
}

export function HomeSessions({ cards }: { cards: DashboardCard[] }): React.JSX.Element {
  const t = useTranslate()
  const now = useNow(60_000)
  const [filter, setFilter] = useState<SessionFilter>('all')
  const allowed = FILTER_STATES[filter]
  const shown = allowed ? cards.filter((card) => allowed.includes(homeSessionState(card))) : cards
  const filters: { id: SessionFilter; label: string }[] = [
    { id: 'all', label: t('auto.components.home.filter.all', 'All') },
    { id: 'working', label: t('auto.components.home.state.working', 'In progress') },
    { id: 'unread', label: t('auto.components.home.filter.unread', 'Unread') },
    { id: 'done', label: t('auto.components.home.filter.done', 'Finished') }
  ]
  return (
    <HomeSection
      title={t('auto.components.home.sessions', 'Sessions')}
      count={cards.length}
      actions={
        <div role="group" className="flex items-center gap-1">
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={filter === item.id}
              onClick={() => setFilter(item.id)}
              className={cn(
                'h-6.5 rounded-full px-2.5 text-xs transition-colors',
                filter === item.id
                  ? 'bg-foreground text-background'
                  : 'bg-muted text-muted-foreground hover:text-foreground'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      }
    >
      {shown.length === 0 ? (
        <HomeEmptyNote>
          {cards.length === 0
            ? t(
                'auto.components.home.noSessions',
                'No sessions yet. Start an agent in any workspace and it shows up here.'
              )
            : t('auto.components.home.noFilteredSessions', 'No sessions in this filter.')}
        </HomeEmptyNote>
      ) : (
        <div className={CARD_GRID}>
          {shown.map((card) => (
            <SessionCard key={card.paneKey} card={card} now={now} />
          ))}
        </div>
      )}
    </HomeSection>
  )
}
