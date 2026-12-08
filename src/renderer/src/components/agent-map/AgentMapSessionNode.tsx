import {
  dashboardCardDisplayState,
  type DashboardCard,
  type DashboardCardSubagent
} from '../../../../shared/agent-status/presentation/dashboard-snapshot'
import { formatAgentTypeLabel } from '../../../../shared/agent-status/presentation/agent-type-label'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { AgentStateDot, agentStateLabel } from '@/components/agent/status/AgentStateDot'
import { HOME_CARD_CLASS } from '../home/home-card'
import {
  HOME_SESSION_STATE_TEXT,
  homeSessionState,
  homeSessionStateLabel,
  homeSessionTitle,
  type HomeSessionState
} from '../home/home-session-state'

const NODE_SURFACE: Partial<Record<HomeSessionState, string>> = {
  attention: 'border-agent-question/30 bg-agent-question/5',
  working: 'border-status-warning-border bg-status-warning-background'
}

export function subagentDotState(
  subagent: DashboardCardSubagent
): 'failed' | DashboardCardSubagent['dotState'] {
  return subagent.failed ? 'failed' : subagent.dotState
}

function SubagentRow({ subagent }: { subagent: DashboardCardSubagent }): React.JSX.Element {
  const t = useTranslate()
  const state = subagentDotState(subagent)
  return (
    <li
      className={cn(
        'flex h-8 min-w-0 items-center gap-2 rounded-lg border bg-card px-2.5 text-xs',
        state === 'working' ? NODE_SURFACE.working : 'border-border'
      )}
    >
      <AgentStateDot state={state} size="sm" title={null} />
      <span className="min-w-0 truncate font-medium">{subagent.name}</span>
      <span className="ml-auto shrink-0 text-muted-foreground">{agentStateLabel(state, t)}</span>
    </li>
  )
}

export function AgentMapSessionNode({
  card,
  selected,
  onSelect,
  onOpen
}: {
  card: DashboardCard
  selected: boolean
  onSelect: (card: DashboardCard) => void
  onOpen: (card: DashboardCard) => void
}): React.JSX.Element {
  const t = useTranslate()
  const state = homeSessionState(card)
  const subagents = card.subagents ?? []
  return (
    <div className="flex w-58 min-w-0 flex-col gap-1.5">
      <button
        type="button"
        data-agent-map-node={card.paneKey}
        aria-pressed={selected}
        onClick={() => onSelect(card)}
        onDoubleClick={() => onOpen(card)}
        className={cn(
          HOME_CARD_CLASS,
          'flex min-h-16 items-start gap-2.5 px-3.5 py-3 text-left shadow-xs transition-colors hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
          NODE_SURFACE[state],
          selected && 'ring-2 ring-ring'
        )}
      >
        <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center">
          <AgentStateDot state={dashboardCardDisplayState(card)} title={null} />
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="line-clamp-2 text-[13px] font-semibold">{homeSessionTitle(card)}</span>
          <span className={cn('truncate text-xs', HOME_SESSION_STATE_TEXT[state])}>
            {formatAgentTypeLabel(card.agentType)} · {homeSessionStateLabel(state, t)}
          </span>
        </span>
      </button>
      {subagents.length > 0 ? (
        <ul
          aria-label={t('auto.components.agentMap.subagents', 'Subagents')}
          className="ml-4 flex flex-col gap-1.5 border-l border-dashed border-border pl-3"
        >
          {subagents.map((subagent) => (
            <SubagentRow key={subagent.id} subagent={subagent} />
          ))}
        </ul>
      ) : null}
    </div>
  )
}
