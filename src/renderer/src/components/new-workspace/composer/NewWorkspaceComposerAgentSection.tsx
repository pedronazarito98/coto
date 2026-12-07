import React from 'react'
import { Settings2 } from 'lucide-react'
import type AgentCombobox from '@/components/agent/AgentCombobox'
import { AgentLaunchPicker } from '@/components/agent/AgentLaunchPicker'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import type { NewWorkspaceComposerCardProps } from './new-workspace-composer-card-props'

// Why: the picker owns its trigger; in the prompt toolbar it reads as a muted chip, not a form field.
const AGENT_CHIP_CLASS =
  'min-w-0 [&_[data-agent-launch-picker-trigger]]:h-7 [&_[data-agent-launch-picker-trigger]]:w-auto [&_[data-agent-launch-picker-trigger]]:max-w-full [&_[data-agent-launch-picker-trigger]]:gap-1.5 [&_[data-agent-launch-picker-trigger]]:rounded-lg [&_[data-agent-launch-picker-trigger]]:border-transparent [&_[data-agent-launch-picker-trigger]]:bg-muted [&_[data-agent-launch-picker-trigger]]:px-2.5 [&_[data-agent-launch-picker-trigger]]:text-xs [&_[data-agent-launch-picker-trigger]]:shadow-none [&_[data-agent-launch-picker-trigger]]:hover:bg-accent'

type NewWorkspaceComposerAgentSectionProps = Pick<
  NewWorkspaceComposerCardProps,
  | 'quickAgent'
  | 'agentSurfaceRows'
  | 'agentPickerDraft'
  | 'agentSetupDisabled'
  | 'onQuickAgentChange'
  | 'agentRows'
  | 'onOpenAgentSettings'
  | 'createDisabled'
  | 'onCreate'
> & {
  visibleQuickAgents: React.ComponentProps<typeof AgentCombobox>['agents']
  defaultTuiAgent: React.ComponentProps<typeof AgentCombobox>['defaultAgent']
  handleSetDefaultAgent: (
    next: Parameters<NonNullable<React.ComponentProps<typeof AgentCombobox>['onSetDefault']>>[0]
  ) => void
}

export function NewWorkspaceComposerAgentSection({
  quickAgent,
  agentSurfaceRows,
  agentPickerDraft,
  agentSetupDisabled,
  onQuickAgentChange,
  onOpenAgentSettings,
  createDisabled,
  onCreate,
  defaultTuiAgent,
  handleSetDefaultAgent
}: NewWorkspaceComposerAgentSectionProps): React.JSX.Element {
  const t = useTranslate()
  return (
    <div
      className="flex min-w-0 items-center gap-1"
      data-contextual-tour-target="workspace-creation-agent"
    >
      <span className="sr-only">
        {t('components.newWorkspace.agentOptional', 'Agent [Optional]')}
      </span>
      <div className={AGENT_CHIP_CLASS}>
        <AgentLaunchPicker
          model={agentSurfaceRows?.model ?? { state: 'loading', placeholderCount: 2 }}
          agent={quickAgent}
          value={agentPickerDraft}
          cli={agentSurfaceRows?.selection.cli === true}
          setupDisabled={agentSetupDisabled}
          onTriggerEnter={createDisabled ? undefined : onCreate}
          emptyLabel={t('auto.components.agent.AgentCombobox.986f946354', 'Blank Terminal')}
          defaultAgent={defaultTuiAgent}
          onSetDefault={handleSetDefaultAgent}
          onSelectBlankTerminal={() => onQuickAgentChange(null)}
          onPick={(agent, draft, entry) => onQuickAgentChange(agent, draft?.surface, draft, entry)}
        />
      </div>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost-muted"
            size="icon-xs"
            onClick={(event) => onOpenAgentSettings(event.currentTarget)}
            tabIndex={-1}
            className="shrink-0"
            aria-label={t(
              'auto.components.NewWorkspaceComposerCard.ab63f25397',
              'Open agent settings'
            )}
          >
            <Settings2 className="size-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top" sideOffset={6}>
          {t('auto.components.NewWorkspaceComposerCard.ba64270bdb', 'Configure agents')}
        </TooltipContent>
      </Tooltip>
    </div>
  )
}
