import { useState } from 'react'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import {
  AUTOMATION_BACKLOG_MAX_CONCURRENT,
  normalizeAutomationBacklogSettings,
  parseClockMinutes,
  type AutomationBacklogSettings as BacklogSettings
} from '../../../../../shared/automations/backlog/automation-backlog-types'
import { tuiAgentDisplayName } from '../../../../../shared/agent-launch/catalog/tui-agent-display-names'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  NumberField,
  SettingsRow,
  SettingsSegmentedControl,
  SettingsSwitchRow
} from '../form-controls/SettingsFormControls'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { openAutomationBacklogDialog } from '../../automations/backlog/AutomationBacklogDialog'

/** A text field that saves on blur or Enter, so typing a time does not save half of it. */
function CommitInput({
  value,
  onCommit,
  ...props
}: Omit<React.ComponentProps<typeof Input>, 'value' | 'onChange'> & {
  value: string
  onCommit: (value: string) => void
}): React.JSX.Element {
  const [draft, setDraft] = useState(value)
  const [prev, setPrev] = useState(value)
  if (value !== prev) {
    setPrev(value)
    setDraft(value)
  }
  const commit = (): void => {
    if (draft !== value) {
      onCommit(draft)
    }
  }
  return (
    <Input
      {...props}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          commit()
        }
      }}
    />
  )
}

export function AutomationBacklogSettings({
  settings,
  updateSettings
}: {
  settings: GlobalSettings
  updateSettings: (updates: Partial<GlobalSettings>) => Promise<void>
}): React.JSX.Element {
  const t = useTranslate()
  const backlog = normalizeAutomationBacklogSettings(settings.automationBacklog)
  const update = (patch: Partial<BacklogSettings>): void =>
    void updateSettings({ automationBacklog: { ...backlog, ...patch } })
  const setTime = (key: 'nightStart' | 'nightEnd', value: string): void => {
    if (parseClockMinutes(value) !== null) {
      update({ [key]: value })
    }
  }

  return (
    <SettingsGroup
      title={t('auto.components.settings.automations.backlog.title', 'Backlog')}
      description={t(
        'auto.components.settings.automations.backlog.description',
        'Small tasks that run on quota that would otherwise be lost. Each item gets a fresh worktree and ends in a draft pull request.'
      )}
    >
      <SettingsSwitchRow
        label={t('auto.components.settings.automations.backlog.enabled', 'Run the backlog')}
        description={t(
          'auto.components.settings.automations.backlog.enabledDescription',
          'Starts items when the usage window resets within an hour with at least 20% left, or during night hours. Stops when 95% of any window is used.'
        )}
        checked={backlog.enabled}
        onChange={() => update({ enabled: !backlog.enabled })}
      />
      <SettingsRow
        label={t('auto.components.settings.automations.backlog.night', 'Night hours')}
        description={t(
          'auto.components.settings.automations.backlog.nightDescription',
          'Items also run between these times. Set both to the same time to turn this off.'
        )}
        control={
          <div className="flex items-center gap-2">
            <CommitInput
              type="time"
              className="w-28"
              aria-label={t('auto.components.settings.automations.backlog.nightStart', 'From')}
              value={backlog.nightStart}
              onCommit={(value) => setTime('nightStart', value)}
            />
            <span className="text-xs text-muted-foreground">
              {t('auto.components.settings.automations.backlog.to', 'to')}
            </span>
            <CommitInput
              type="time"
              className="w-28"
              aria-label={t('auto.components.settings.automations.backlog.nightEnd', 'To')}
              value={backlog.nightEnd}
              onCommit={(value) => setTime('nightEnd', value)}
            />
          </div>
        }
      />
      <NumberField
        label={t('auto.components.settings.automations.backlog.concurrent', 'Items at a time')}
        value={backlog.maxConcurrent}
        defaultValue={1}
        min={1}
        max={AUTOMATION_BACKLOG_MAX_CONCURRENT}
        integer
        onChange={(value) => update({ maxConcurrent: value })}
      />
      <SettingsRow
        label={t('auto.components.settings.automations.backlog.agent', 'Agent')}
        description={t(
          'auto.components.settings.automations.backlog.agentDescription',
          'Its plan’s usage decides when items run.'
        )}
        control={
          <SettingsSegmentedControl
            value={backlog.agentId === 'codex' ? 'codex' : 'claude'}
            onChange={(agentId) => update({ agentId })}
            ariaLabel={t('auto.components.settings.automations.backlog.agent', 'Agent')}
            options={[
              { value: 'claude', label: tuiAgentDisplayName('claude') },
              { value: 'codex', label: tuiAgentDisplayName('codex') }
            ]}
          />
        }
      />
      <SettingsRow
        label={t('auto.components.settings.automations.backlog.model', 'Model')}
        control={
          <CommitInput
            className="w-48"
            aria-label={t('auto.components.settings.automations.backlog.model', 'Model')}
            placeholder={t(
              'auto.components.settings.automations.backlog.modelPlaceholder',
              'Agent default'
            )}
            value={backlog.model ?? ''}
            onCommit={(value) => update({ model: value.trim() || null })}
          />
        }
      />
      <SettingsRow
        label={t('auto.components.settings.automations.backlog.permission', 'Permissions')}
        description={t(
          'auto.components.settings.automations.backlog.permissionDescription',
          'Nobody is there to approve steps. Auto lets the agent’s auto mode decide; Agent’s own can stop a run at its first approval prompt.'
        )}
        control={
          <SettingsSegmentedControl
            value={backlog.permissionMode}
            onChange={(permissionMode) => update({ permissionMode })}
            ariaLabel={t('auto.components.settings.automations.backlog.permission', 'Permissions')}
            options={[
              {
                value: 'auto',
                label: t('auto.components.settings.automations.backlog.permissionAuto', 'Auto')
              },
              {
                value: 'own',
                label: t(
                  'auto.components.settings.automations.backlog.permissionOwn',
                  'Agent’s own'
                )
              }
            ]}
          />
        }
      />
      <SettingsRow
        label={t('auto.components.settings.automations.backlog.items', 'Items')}
        control={
          <Button variant="outline" size="sm" onClick={() => openAutomationBacklogDialog()}>
            {t('auto.components.settings.automations.backlog.open', 'Open backlog')}
          </Button>
        }
      />
    </SettingsGroup>
  )
}
