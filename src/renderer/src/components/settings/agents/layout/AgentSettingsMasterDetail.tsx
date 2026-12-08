import { useState } from 'react'
import type { AgentCatalogEntry } from '@/lib/agent-catalog/agent-catalog'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store/index'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import { SettingsGroup } from '../../section-layout/SettingsGroup'
import { AgentCatalogRow, type AgentCatalogRowProps } from '../launch/AgentCatalogRow'
import { getAgentSettingsRowId } from '../agent-settings-navigation'
import { AgentChoiceProvider, type AgentSettingsGeneralContent } from './agent-settings-layout'
import {
  agentSettingsSelectionForTarget,
  resolveAgentSettingsSelection,
  type AgentSettingsSelection
} from './agent-settings-selection'
import { AgentSettingsDetail } from './AgentSettingsDetail'
import { AgentSettingsList } from './AgentSettingsList'

/** Settings › Agents: the installed agents on the left, the picked agent (or every agent's settings) beside. */
export function AgentSettingsMasterDetail({
  general,
  defaultsGroup,
  defaultAgent,
  detectedAgents,
  undetectedAgents,
  detectionPending,
  detectionFailed,
  isRefreshing,
  onRefresh,
  getRowProps
}: {
  general: AgentSettingsGeneralContent
  defaultsGroup: React.ReactNode
  defaultAgent: string | null | undefined
  detectedAgents: AgentCatalogEntry[]
  undetectedAgents: AgentCatalogEntry[]
  detectionPending: boolean
  detectionFailed: boolean
  isRefreshing: boolean
  onRefresh: () => void
  getRowProps: (agent: AgentCatalogEntry, isDetected: boolean) => AgentCatalogRowProps
}): React.JSX.Element {
  const query = useAppStore((state) => state.settingsSearchQuery)
  const target = useAppStore((state) => state.settingsNavigationTarget)
  const searching = query.trim() !== ''
  const [picked, setPicked] = useState<AgentSettingsSelection | null>(() =>
    target?.pane === 'agents' ? agentSettingsSelectionForTarget(target.sectionId) : null
  )
  // Why in render: a link or a new search must change the view before its target is scrolled to.
  const [seen, setSeen] = useState({ target, searching })
  if (seen.target !== target || seen.searching !== searching) {
    setSeen({ target, searching })
    if (seen.target !== target && target?.pane === 'agents' && target.sectionId) {
      setPicked(agentSettingsSelectionForTarget(target.sectionId))
    } else if (searching && !seen.searching) {
      setPicked(null)
    }
  }
  const rows = detectedAgents.map((agent) => getRowProps(agent, true))
  const selection = resolveAgentSettingsSelection({
    picked,
    searching,
    installed: rows.map((row) => row.agentId),
    available: undetectedAgents.map((agent) => agent.id),
    defaultAgent
  })
  const selectedRow = rows.find((row) => row.agentId === selection)
  const showAgentChoice = (): void => {
    const row = rows.find((candidate) => candidate.opensAs && candidate.isEnabled)
    if (!row) {
      setPicked(null)
      return
    }
    setPicked(row.agentId)
    requestAnimationFrame(() => {
      document
        .querySelector<HTMLElement>('[data-agent-opens-as] input:checked:not(:disabled)')
        ?.focus()
    })
  }
  return (
    <AgentChoiceProvider value={showAgentChoice}>
      <div className="grid grid-cols-[15rem_minmax(0,1fr)] items-start gap-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <div className="sticky top-0">
          <AgentSettingsList
            rows={rows}
            availableCount={undetectedAgents.length}
            selection={selection}
            onSelect={setPicked}
            detectionPending={detectionPending}
            detectionFailed={detectionFailed}
            isRefreshing={isRefreshing}
            onRefresh={onRefresh}
          />
        </div>
        <div className="min-w-0">
          {selectedRow ? (
            <div id={getAgentSettingsRowId(selectedRow.agentId)} className="scroll-mt-8">
              <AgentSettingsDetail
                key={selectedRow.agentId}
                row={selectedRow}
                isDefault={defaultAgent === selectedRow.agentId}
                isRefreshing={isRefreshing}
                onRefresh={onRefresh}
              />
            </div>
          ) : selection === 'available' ? (
            <AvailableAgents agents={undetectedAgents} getRowProps={getRowProps} />
          ) : (
            <div className="space-y-8">
              {general.lead}
              {defaultsGroup}
              {general.trail}
            </div>
          )}
        </div>
      </div>
    </AgentChoiceProvider>
  )
}

function AvailableAgents({
  agents,
  getRowProps
}: {
  agents: AgentCatalogEntry[]
  getRowProps: (agent: AgentCatalogEntry, isDetected: boolean) => AgentCatalogRowProps
}): React.JSX.Element {
  const t = useTranslate()
  const [expanded, setExpanded] = useState<Partial<Record<TuiAgent, boolean>>>({})
  return (
    <SettingsGroup
      title={t('auto.components.settings.AgentsPane.e8da2af684', 'Available to install')}
      description={t(
        'auto.components.settings.agentsLayout.availableDescription',
        'Agents Coto knows but didn’t find on this host. If one is installed outside PATH, enter its path.'
      )}
    >
      {agents.map((agent) => (
        <div key={agent.id} id={getAgentSettingsRowId(agent.id)} data-settings-row="">
          <AgentCatalogRow
            {...getRowProps(agent, false)}
            expanded={expanded[agent.id] ?? false}
            onExpandedChange={(open) =>
              setExpanded((previous) => ({ ...previous, [agent.id]: open }))
            }
          />
        </div>
      ))}
    </SettingsGroup>
  )
}
