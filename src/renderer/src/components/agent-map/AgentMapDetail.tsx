import { Columns2, SquareTerminal } from 'lucide-react'
import {
  dashboardCardDisplayState,
  type DashboardCard
} from '../../../../shared/agent-status/presentation/dashboard-snapshot'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { formatUiRelativeTime } from '@/i18n/relative-time-format'
import { cn } from '@/lib/class-names'
import { useNow } from '@/lib/window-activity/use-now'
import { Button } from '@/components/ui/button'
import { AgentStateDot, agentStateLabel } from '@/components/agent/status/AgentStateDot'
import { AgentTypeIcon } from '@/components/agent/icons/agent-type-icon'
import { HOME_CARD_CLASS, HomeRailCard } from '../home/home-card'
import {
  HOME_SESSION_STATE_TEXT,
  homeSessionState,
  homeSessionStateLabel,
  homeSessionTitle
} from '../home/home-session-state'
import type { AgentMapArea } from './agent-map-model'
import { AgentMapLaneChip } from './AgentMapArea'
import { subagentDotState } from './AgentMapSessionNode'

function FactRow({
  label,
  children
}: {
  label: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="flex min-w-0 items-center gap-3 text-[12.5px] leading-5">
      <span className="w-23 shrink-0 text-muted-foreground">{label}</span>
      <span className="flex min-w-0 items-center">{children}</span>
    </div>
  )
}

function SessionSummary({
  card,
  parent
}: {
  card: DashboardCard
  parent: DashboardCard | null
}): React.JSX.Element {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  const now = useNow(30_000)
  const state = homeSessionState(card)
  const ago = card.startedAt > 0 ? formatUiRelativeTime(card.startedAt - now, intlLocale) : null
  return (
    <article className={cn(HOME_CARD_CLASS, 'flex min-w-0 flex-col gap-2.5 px-4 py-3.5')}>
      <div className="flex items-center gap-2">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 text-xs font-medium',
            HOME_SESSION_STATE_TEXT[state]
          )}
        >
          <AgentStateDot state={dashboardCardDisplayState(card)} title={null} />
          {homeSessionStateLabel(state, t)}
        </span>
        <AgentTypeIcon agentType={card.agentType} size={16} className="ml-auto" />
      </div>
      <h2 className="line-clamp-2 text-[15px] font-semibold">{homeSessionTitle(card)}</h2>
      <p className="text-[13px] text-muted-foreground">
        {parent
          ? t('auto.components.agentMap.createdBy', 'Created by {{parent}}', {
              parent: homeSessionTitle(parent)
            })
          : t('auto.components.agentMap.started', 'Started')}
        {ago ? ` · ${ago}` : ''}
      </p>
    </article>
  )
}

export function AgentMapDetail({
  card,
  area,
  parentArea,
  parent,
  onOpen,
  onSideBySide
}: {
  card: DashboardCard | null
  area: AgentMapArea | null
  parentArea: AgentMapArea | null
  parent: DashboardCard | null
  onOpen: (card: DashboardCard) => void
  /** Null when the session's workspace is already the active one. */
  onSideBySide: ((card: DashboardCard) => void) | null
}): React.JSX.Element {
  const t = useTranslate()
  if (!card) {
    return (
      <p className="px-1 text-[13px] text-muted-foreground">
        {t('auto.components.agentMap.pickSession', 'Select a session on the map to see it here.')}
      </p>
    )
  }
  const subagents = card.subagents ?? []
  const message = card.askSummary ?? card.lastAgentMessage
  return (
    <>
      <SessionSummary card={card} parent={parent} />
      {area ? (
        <HomeRailCard
          title={
            area.kind === 'folder'
              ? t('auto.components.agentMap.folderTitle', 'Folder')
              : t('auto.components.agentMap.worktreeTitle', 'Worktree')
          }
        >
          <FactRow
            label={
              area.kind === 'folder'
                ? t('auto.components.agentMap.name', 'Name')
                : t('auto.components.agentMap.branch', 'Branch')
            }
          >
            <AgentMapLaneChip area={area} />
          </FactRow>
          {parentArea ? (
            <FactRow label={t('auto.components.agentMap.bornFrom', 'Branched from')}>
              <AgentMapLaneChip area={parentArea} />
            </FactRow>
          ) : null}
          {area.review ? (
            <FactRow label={t('auto.components.agentMap.review', 'Review')}>
              {t('auto.components.agentMap.pullRequest', 'PR #{{number}}', {
                number: area.review.number
              })}
            </FactRow>
          ) : null}
          {card.hostLabel ? (
            <FactRow label={t('auto.components.agentMap.host', 'Host')}>
              <span className="truncate">{card.hostLabel}</span>
            </FactRow>
          ) : null}
        </HomeRailCard>
      ) : null}
      {subagents.length > 0 ? (
        <HomeRailCard
          title={t('auto.components.agentMap.subagents', 'Subagents')}
          extra={<span className="tabular-nums">{subagents.length}</span>}
        >
          <ul className="flex flex-col">
            {subagents.map((subagent) => {
              const state = subagentDotState(subagent)
              return (
                <li key={subagent.id} className="flex h-7 min-w-0 items-center gap-2 text-[12.5px]">
                  <AgentStateDot state={state} size="sm" title={null} />
                  <span className="min-w-0 flex-1 truncate">{subagent.name}</span>
                  <span className="shrink-0 text-muted-foreground">
                    {agentStateLabel(state, t)}
                  </span>
                </li>
              )
            })}
          </ul>
        </HomeRailCard>
      ) : null}
      {message ? (
        <HomeRailCard
          title={
            card.askSummary
              ? t('auto.components.agentMap.question', 'Question')
              : t('auto.components.agentMap.lastMessage', 'Last message')
          }
        >
          <p className="line-clamp-8 rounded-lg bg-muted/60 px-3 py-2.5 font-mono text-[11.5px] leading-[17px] whitespace-pre-wrap text-foreground/80">
            {message}
          </p>
        </HomeRailCard>
      ) : null}
      <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
        <Button variant="outline" size="sm" onClick={() => onOpen(card)}>
          <SquareTerminal aria-hidden />
          {t('auto.components.agentMap.openSession', 'Open session')}
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={!onSideBySide}
          onClick={() => onSideBySide?.(card)}
        >
          <Columns2 aria-hidden />
          {t('auto.components.agentMap.sideBySide', 'Side by side')}
        </Button>
      </div>
    </>
  )
}
