import { useId, useRef } from 'react'
import { ExternalLink, RefreshCw } from 'lucide-react'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { openAppHttpLinkFromAnchor } from '@/lib/browser/navigation/app-http-link-open'
import { Button } from '../../../ui/button'
import { SettingsBadge } from '../../form-controls/SettingsFormControls'
import { SettingsGroup } from '../../section-layout/SettingsGroup'
import type { AgentCatalogRowProps } from '../launch/AgentCatalogRow'
import { AgentCatalogRowPanel } from '../launch/AgentCatalogRowPanel'
import { SettingsChoiceTile } from '../../form-controls/SettingsChoiceTile'

/** One installed agent: how it opens, then the command, arguments and permissions new sessions get. */
export function AgentSettingsDetail({
  row,
  isDefault,
  isRefreshing,
  onRefresh
}: {
  row: AgentCatalogRowProps
  isDefault: boolean
  isRefreshing: boolean
  onRefresh: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const permissionRef = useRef<HTMLDivElement>(null)
  return (
    <div className="flex flex-col gap-7">
      <div className="flex items-center gap-3.5">
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-md border border-border bg-card',
            !row.isEnabled && 'opacity-45'
          )}
        >
          <AgentIcon agent={row.agentId} size={24} />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-xl font-semibold tracking-tight">{row.label}</h3>
            {isDefault ? (
              <SettingsBadge>
                {t('auto.components.settings.agentsLayout.defaultBadge', 'Default')}
              </SettingsBadge>
            ) : null}
          </div>
          <p className="truncate font-mono text-xs text-muted-foreground">
            {row.cmdOverride ?? row.defaultCmd}
            {row.launchArgs ? ` ${row.launchArgs}` : null}
          </p>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {row.cliUpdate}
          <Button variant="ghost" size="sm" asChild>
            <a
              href={row.homepageUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={openAppHttpLinkFromAnchor}
            >
              {t('auto.components.settings.AgentsPane.fe4d630c94', 'Docs')}
              <ExternalLink className="size-3" />
            </a>
          </Button>
          <Button variant="outline" size="sm" onClick={onRefresh} disabled={isRefreshing}>
            <RefreshCw className={cn('size-3.5', isRefreshing && 'animate-spin')} />
            {t('auto.components.settings.agentsLayout.check', 'Check')}
          </Button>
        </div>
      </div>

      {row.opensAs ? <AgentOpensAsTiles row={row} /> : null}

      <SettingsGroup
        title={t('auto.components.settings.agentsLayout.newSessions', 'New sessions')}
        description={t(
          'auto.components.settings.agentsLayout.newSessionsDescription',
          'The command, arguments and permissions {{agent}} starts with.',
          { agent: row.label }
        )}
      >
        <div className="space-y-3 py-4">
          <AgentCatalogRowPanel row={row} permissionRef={permissionRef} />
        </div>
      </SettingsGroup>
    </div>
  )
}

function AgentOpensAsTiles({ row }: { row: AgentCatalogRowProps }): React.JSX.Element | null {
  const t = useTranslate()
  const name = useId()
  const opensAs = row.opensAs
  if (!opensAs) {
    return null
  }
  return (
    <section data-agent-opens-as="" className="flex flex-col gap-2.5">
      <h3 className="px-1 text-settings-heading font-semibold">
        {t('auto.components.settings.agentsLayout.opensAs', 'Open as')}
      </h3>
      <div role="radiogroup" className="grid grid-cols-2 gap-3">
        <SettingsChoiceTile
          name={name}
          checked={opensAs.value === 'chat'}
          pending={false}
          disabled={!row.isEnabled}
          previewClassName="h-[92px]"
          title={t('settings.agents.defaultOpensAsChat', 'Chat')}
          description={t(
            'auto.components.settings.agentsLayout.chatDescription',
            'Formatted messages, steps and previews.'
          )}
          preview={<ChatPreview />}
          onSelect={() => opensAs.onChange('chat')}
        />
        <SettingsChoiceTile
          name={name}
          checked={opensAs.value === 'cli'}
          pending={false}
          disabled={!row.isEnabled || opensAs.cliMissing}
          previewClassName="h-[92px]"
          title={t('auto.components.settings.agentsLayout.terminal', 'Terminal')}
          description={
            opensAs.cliMissing
              ? t(
                  'settings.agents.installCliForTerminal',
                  'Install the {{value0}} CLI to open it in a terminal.',
                  { value0: row.label }
                )
              : t(
                  'auto.components.settings.agentsLayout.terminalDescription',
                  'The agent’s own CLI.'
                )
          }
          preview={<TerminalPreview label={row.label} />}
          onSelect={() => opensAs.onChange('cli')}
        />
      </div>
    </section>
  )
}

function ChatPreview(): React.JSX.Element {
  return (
    <div className="flex h-full flex-col gap-1.5 rounded-md border border-border bg-background p-2.5">
      <span className="h-3 w-1/2 self-end rounded-full bg-muted" />
      <span className="h-1.5 w-4/5 rounded-full bg-muted" />
      <span className="h-1.5 w-3/5 rounded-full bg-muted" />
      <span className="mt-auto flex gap-1">
        <span className="h-3.5 w-10 rounded-sm border border-border bg-accent" />
        <span className="h-3.5 w-10 rounded-sm border border-border bg-accent" />
      </span>
    </div>
  )
}

// Shapes rather than text: the preview stands for any agent's own terminal output.
function TerminalPreview({ label }: { label: string }): React.JSX.Element {
  return (
    <div className="flex h-full flex-col gap-1.5 rounded-md border border-border bg-background p-2.5 font-mono text-3xs leading-tight">
      <span className="text-foreground">{label}</span>
      <span className="h-1.5 w-3/5 rounded-full bg-muted" />
      <span className="h-1.5 w-4/5 rounded-full bg-muted" />
      <span className="mt-auto h-2.5 w-1.5 bg-foreground" />
    </div>
  )
}
