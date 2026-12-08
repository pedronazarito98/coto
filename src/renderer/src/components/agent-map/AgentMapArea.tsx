import { Folder } from 'lucide-react'
import type { DashboardCard } from '../../../../shared/agent-status/presentation/dashboard-snapshot'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type { AgentMapArea as AgentMapAreaModel } from './agent-map-model'
import { laneAreaStyle, laneChipStyle, laneDotStyle } from './agent-map-lanes'
import { AgentMapSessionNode } from './AgentMapSessionNode'

export type AgentMapSelection = {
  selectedPaneKey: string | null
  onSelect: (card: DashboardCard) => void
  onOpen: (card: DashboardCard) => void
}

export function AgentMapLaneChip({
  area
}: {
  area: Pick<AgentMapAreaModel, 'label' | 'lane' | 'kind'>
}): React.JSX.Element {
  return (
    <span
      className={cn(
        'inline-flex h-5.5 min-w-0 items-center gap-1.5 rounded-full px-2 text-xs whitespace-nowrap',
        area.kind === 'worktree' && 'font-mono'
      )}
      style={laneChipStyle(area.lane)}
    >
      {area.kind === 'folder' ? (
        <Folder className="size-3 shrink-0" aria-hidden />
      ) : (
        <span className="size-1.75 shrink-0 rounded-full" style={laneDotStyle(area.lane)} />
      )}
      <span className="min-w-0 truncate">{area.label}</span>
    </span>
  )
}

function SessionNodes({
  sessions,
  selection
}: {
  sessions: DashboardCard[]
  selection: AgentMapSelection
}): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
      {sessions.map((card) => (
        <AgentMapSessionNode
          key={card.paneKey}
          card={card}
          selected={card.paneKey === selection.selectedPaneKey}
          onSelect={selection.onSelect}
          onOpen={selection.onOpen}
        />
      ))}
    </div>
  )
}

export function AgentMapMainStrip({
  area,
  selection
}: {
  area: AgentMapAreaModel
  selection: AgentMapSelection
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <section
      data-agent-map-area={area.worktreeId}
      aria-label={area.label}
      className="flex flex-col gap-3 rounded-xl border px-4 py-3"
      style={laneAreaStyle(null)}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <AgentMapLaneChip area={area} />
        <span className="truncate text-xs text-muted-foreground">
          {area.kind === 'folder'
            ? t('auto.components.agentMap.folder', 'folder')
            : t('auto.components.agentMap.main', 'main checkout')}
          {area.sessions.length === 0
            ? ` · ${t('auto.components.agentMap.noSessions', 'no sessions')}`
            : ''}
        </span>
      </div>
      {area.sessions.length > 0 ? (
        <SessionNodes sessions={area.sessions} selection={selection} />
      ) : null}
    </section>
  )
}

export function AgentMapAreaView({
  area,
  nested,
  selection
}: {
  area: AgentMapAreaModel
  nested: boolean
  selection: AgentMapSelection
}): React.JSX.Element {
  const t = useTranslate()
  const kindLabel =
    area.kind === 'folder'
      ? t('auto.components.agentMap.folder', 'folder')
      : nested
        ? t('auto.components.agentMap.child', 'child')
        : t('auto.components.agentMap.worktree', 'worktree')
  const label = (
    <div className="flex min-w-0 items-center gap-2">
      <AgentMapLaneChip area={area} />
      <span className="shrink-0 text-xs text-muted-foreground">
        {kindLabel}
        {area.review
          ? ` · ${t('auto.components.agentMap.pullRequest', 'PR #{{number}}', { number: area.review.number })}`
          : ''}
      </span>
    </div>
  )
  return (
    <section
      data-agent-map-area={area.worktreeId}
      aria-label={area.label}
      className="flex min-w-0 flex-col gap-3.5 rounded-xl border p-4"
      style={laneAreaStyle(area.lane)}
    >
      {/* Child labels sit at the bottom so spawn links from the parent land on the nodes, not the label. */}
      {nested ? null : label}
      {area.sessions.length > 0 ? (
        <SessionNodes sessions={area.sessions} selection={selection} />
      ) : null}
      {area.children.length > 0 ? (
        <div className="flex flex-wrap items-start gap-3">
          {area.children.map((child) => (
            <AgentMapAreaView key={child.worktreeId} area={child} nested selection={selection} />
          ))}
        </div>
      ) : null}
      {nested ? label : null}
    </section>
  )
}
