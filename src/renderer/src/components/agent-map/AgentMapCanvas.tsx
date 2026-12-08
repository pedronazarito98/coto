import { useMemo } from 'react'
import { Plus } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import type { AgentMapModel } from './agent-map-model'
import { homeSessionState } from '../home/home-session-state'
import { AgentMapConnectors, type AgentMapEdge } from './AgentMapConnectors'
import { AgentMapAreaView, AgentMapMainStrip, type AgentMapSelection } from './AgentMapArea'

function collectEdges(model: AgentMapModel): AgentMapEdge[] {
  const edges: AgentMapEdge[] = []
  const paneKeys = new Set<string>()
  for (const area of model.areasById.values()) {
    for (const card of area.sessions) {
      paneKeys.add(card.paneKey)
    }
  }
  for (const area of model.areasById.values()) {
    for (const card of area.sessions) {
      if (card.parentPaneKey && paneKeys.has(card.parentPaneKey)) {
        edges.push({
          key: `${card.parentPaneKey}->${card.paneKey}`,
          from: { attr: 'data-agent-map-node', id: card.parentPaneKey },
          to: { attr: 'data-agent-map-node', id: card.paneKey },
          live: homeSessionState(card) === 'working'
        })
      }
    }
  }
  // Only recorded lineage draws a link from main; branches of unknown origin just sit beside it.
  const main = model.main
  if (main) {
    for (const root of model.roots) {
      if (root.parentWorktreeId === main.worktreeId) {
        edges.push({
          key: `${main.worktreeId}->${root.worktreeId}`,
          from: { attr: 'data-agent-map-area', id: main.worktreeId },
          to: { attr: 'data-agent-map-area', id: root.worktreeId },
          live: false,
          maxDrop: 64
        })
      }
    }
  }
  return edges
}

export function AgentMapCanvas({
  model,
  selection,
  onCreateWorktree
}: {
  model: AgentMapModel
  selection: AgentMapSelection
  onCreateWorktree: (() => void) | null
}): React.JSX.Element {
  const t = useTranslate()
  const edges = useMemo(() => collectEdges(model), [model])
  return (
    <div className="relative flex min-h-full w-full flex-col gap-10 bg-[radial-gradient(var(--border)_1px,transparent_1px)] bg-size-[20px_20px] p-4">
      {model.main ? <AgentMapMainStrip area={model.main} selection={selection} /> : null}
      <div className="flex flex-wrap items-start gap-6">
        {model.roots.map((area) => (
          <AgentMapAreaView
            key={area.worktreeId}
            area={area}
            nested={false}
            selection={selection}
          />
        ))}
        {onCreateWorktree ? (
          <button
            type="button"
            onClick={onCreateWorktree}
            className="flex h-14 w-60 items-center justify-center gap-2 rounded-xl border-[1.5px] border-dashed border-border text-[13px] text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Plus className="size-4" aria-hidden />
            {t('auto.components.agentMap.newWorktree', 'New worktree')}
          </button>
        ) : null}
      </div>
      <AgentMapConnectors edges={edges} />
    </div>
  )
}
