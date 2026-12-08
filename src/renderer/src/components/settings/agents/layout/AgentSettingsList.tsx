import { AlertTriangle, Plus, RefreshCw, SlidersHorizontal } from 'lucide-react'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { Button } from '../../../ui/button'
import { Switch } from '../../../ui/switch'
import type { AgentCatalogRowProps } from '../launch/AgentCatalogRow'
import { AGENTS_INSTALLED_SECTION_ID } from '../agents-search'
import type { AgentSettingsSelection } from './agent-settings-selection'

const ITEM_CLASS =
  'flex w-full items-center gap-2.5 rounded-xl p-2.5 text-left outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50'

function itemStateClass(selected: boolean): string {
  return selected
    ? 'border border-border bg-card shadow-xs'
    : 'border border-transparent hover:bg-accent'
}

/** The left column: every agent's settings, then each installed agent, then the ones to install. */
export function AgentSettingsList({
  rows,
  availableCount,
  selection,
  onSelect,
  detectionPending,
  detectionFailed,
  isRefreshing,
  onRefresh
}: {
  rows: AgentCatalogRowProps[]
  availableCount: number
  selection: AgentSettingsSelection
  onSelect: (selection: AgentSettingsSelection) => void
  detectionPending: boolean
  detectionFailed: boolean
  isRefreshing: boolean
  onRefresh: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <nav
      aria-label={t('auto.components.settings.agentsLayout.listLabel', 'Agents')}
      className="flex flex-col gap-1.5"
    >
      <button
        type="button"
        aria-current={selection === 'general' ? 'true' : undefined}
        onClick={() => onSelect('general')}
        className={cn(ITEM_CLASS, itemStateClass(selection === 'general'))}
      >
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground">
          <SlidersHorizontal className="size-4" />
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-[13px] font-medium">
            {t('auto.components.settings.agentsLayout.allAgents', 'All agents')}
          </span>
          <span className="truncate text-xs text-muted-foreground">
            {t(
              'auto.components.settings.agentsLayout.allAgentsDetail',
              'Defaults, permissions and behavior'
            )}
          </span>
        </span>
      </button>

      <div className="mt-3 flex items-center px-1.5 pb-1 text-2xs font-semibold tracking-wider text-muted-foreground uppercase">
        {t('auto.components.settings.agentsLayout.installed', 'Installed agents')}
        <span className="ml-1.5 font-medium tracking-normal normal-case tabular-nums">
          {rows.length}
        </span>
        <Button
          type="button"
          variant="ghost-muted"
          size="icon-xs"
          onClick={onRefresh}
          disabled={isRefreshing}
          aria-label={t(
            'auto.components.settings.AgentsPane.13647f9f80',
            'Re-read your shell PATH and re-detect installed agents'
          )}
          className="ml-auto"
        >
          <RefreshCw className={cn('size-3', isRefreshing && 'animate-spin')} />
        </Button>
      </div>

      <div
        id={AGENTS_INSTALLED_SECTION_ID}
        tabIndex={-1}
        data-agent-inventory-state={
          detectionFailed ? 'failed' : detectionPending ? 'pending' : 'ready'
        }
        className="flex flex-col gap-1.5 outline-none"
      >
        {rows.map((row) => (
          <AgentSettingsListItem
            key={row.agentId}
            row={row}
            selected={selection === row.agentId}
            onSelect={() => onSelect(row.agentId)}
          />
        ))}
        {detectionPending && !detectionFailed ? (
          <p className="px-2.5 py-2 text-xs text-muted-foreground">
            {t('auto.components.settings.AgentsPane.d83834f5e6', 'Detecting installed agents…')}
          </p>
        ) : null}
        {detectionFailed ? (
          <p className="flex items-start gap-2 px-2.5 py-2 text-xs text-destructive">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
            {t(
              'auto.components.settings.AgentsPane.remoteDetectionFailed',
              'Couldn’t detect installed agents. Check the host connection and try again.'
            )}
          </p>
        ) : null}
        {rows.length === 0 && !detectionPending && !detectionFailed ? (
          <p className="px-2.5 py-2 text-xs text-muted-foreground">
            {t(
              'auto.components.settings.AgentsPane.noAgentsDetected',
              'No agents detected. If one is installed, the probe may have timed out.'
            )}
          </p>
        ) : null}
      </div>

      {availableCount > 0 ? (
        <button
          type="button"
          aria-current={selection === 'available' ? 'true' : undefined}
          onClick={() => onSelect('available')}
          className={cn(
            'mt-1.5 flex h-9 items-center gap-2 rounded-xl border border-dashed px-2.5 text-[13px] outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50',
            selection === 'available'
              ? 'border-foreground/40 bg-card text-foreground'
              : 'border-border text-muted-foreground hover:bg-accent hover:text-foreground'
          )}
        >
          <Plus className="size-4" />
          {t('auto.components.settings.agentsLayout.addAgent', 'Add agent')}
          <span className="ml-auto text-xs tabular-nums">{availableCount}</span>
        </button>
      ) : null}
    </nav>
  )
}

function AgentSettingsListItem({
  row,
  selected,
  onSelect
}: {
  row: AgentCatalogRowProps
  selected: boolean
  onSelect: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const status = !row.isEnabled
    ? {
        label: t('auto.components.settings.agentsLayout.statusOff', 'Turned off'),
        dot: 'bg-muted-foreground/50'
      }
    : row.isDetected
      ? {
          label: t('auto.components.settings.agentsLayout.statusInstalled', 'Installed'),
          dot: 'bg-status-success'
        }
      : {
          label: t('auto.components.settings.agentsLayout.statusChatOnly', 'Chat only'),
          dot: 'bg-status-success'
        }
  return (
    // The card selects the agent; the switch inside it only turns the agent on or off.
    <div
      className={cn(ITEM_CLASS, itemStateClass(selected), 'cursor-pointer')}
      onClick={(event) => {
        if (!(event.target instanceof Element) || !event.target.closest('[role="switch"]')) {
          onSelect()
        }
      }}
    >
      <span
        className={cn(
          'flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-background',
          !row.isEnabled && 'opacity-45'
        )}
      >
        <AgentIcon agent={row.agentId} size={16} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <button
          type="button"
          aria-current={selected ? 'true' : undefined}
          className="truncate rounded-sm text-left text-[13px] font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {row.label}
        </button>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span aria-hidden className={cn('size-1.5 shrink-0 rounded-full', status.dot)} />
          <span className="truncate">{status.label}</span>
        </span>
      </span>
      <Switch
        checked={row.isEnabled}
        onCheckedChange={row.onSetEnabled}
        aria-label={t('auto.components.settings.AgentsPane.1c9a9679ec', '{{value0}} availability', {
          value0: row.label
        })}
      />
    </div>
  )
}
