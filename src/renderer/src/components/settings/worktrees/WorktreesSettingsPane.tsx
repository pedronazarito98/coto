import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { runtimeTargetEnvironmentId } from '@/runtime/rpc/targets/runtime-client-target'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store/index'
import { GeneralWorkspaceSettingsSection } from '../general/GeneralWorkspaceSettingsSection'
import { useOpenInMenuDraft } from '../general/OpenInMenuSetting'
import { useWorktreeVisibilityDefaultsSupport } from '../general/use-worktree-visibility-defaults-support'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { SettingsNavigationRow } from '../form-controls/SettingsNavigationRow'
import { BranchPrefixSetting } from '../source-control/BranchPrefixSetting'
import { KeepLocalMainUpToDateSetting } from '../source-control/KeepLocalMainUpToDateSetting'
import type { SettingsHostScope } from '../host-scope/settings-host-scope'
import { useWorkspaceCleanupHostRules } from '../workspace-cleanup/use-workspace-cleanup-host-rules'
import { formatWorkspaceCleanupRuleSummary } from '../workspace-cleanup/workspace-cleanup-rule-summary'

/** Settings › Worktrees: where new worktrees go, how their branches start, and their cleanup. */
export function WorktreesSettingsPane({
  settings,
  defaultScope,
  updateSettings,
  updateSettingsOrThrow,
  displayedGitUsername,
  hostScope,
  showCleanup
}: {
  settings: GlobalSettings
  /** The host new worktrees and their visibility defaults go to. */
  defaultScope: RuntimeClientTarget
  updateSettings: (updates: Partial<GlobalSettings>) => void
  updateSettingsOrThrow: (updates: Partial<GlobalSettings>) => void | Promise<void>
  displayedGitUsername: string
  hostScope: SettingsHostScope
  /** Cleanup rules live on a desktop host; a paired browser has none to link to. */
  showCleanup: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const openInDraft = useOpenInMenuDraft(settings.openInApplications)
  const support = useWorktreeVisibilityDefaultsSupport(defaultScope)
  const hostKey = runtimeTargetEnvironmentId(hostScope.target) ?? 'local'
  const shared = {
    settings,
    updateSettings,
    updateSettingsOrThrow,
    openInDraft,
    hostScope,
    ...support
  }
  return (
    <>
      <GeneralWorkspaceSettingsSection {...shared} page="folder" />
      <SettingsGroup title={t('auto.components.settings.worktrees.branches', 'Branches')}>
        <BranchPrefixSetting
          // A fresh row per host, so one host's unsaved draft never shows on another.
          key={`branch-prefix:${hostKey}`}
          hostScope={hostScope}
          settings={settings}
          updateSettings={updateSettings}
          displayedGitUsername={displayedGitUsername}
        />
        <KeepLocalMainUpToDateSetting
          key={`refresh-base-ref:${hostKey}`}
          hostScope={hostScope}
          settings={settings}
          updateSettings={updateSettings}
        />
      </SettingsGroup>
      {showCleanup ? (
        <WorktreeCleanupLink
          hostScope={hostScope}
          settings={settings}
          updateSettings={updateSettingsOrThrow}
        />
      ) : null}
      <GeneralWorkspaceSettingsSection {...shared} page="worktrees" />
    </>
  )
}

/** Cleanup's rules confirm what they'd remove before turning on, so they're edited on its own page. */
function WorktreeCleanupLink({
  hostScope,
  settings,
  updateSettings
}: {
  hostScope: SettingsHostScope
  settings: GlobalSettings
  updateSettings: (updates: Partial<GlobalSettings>) => void | Promise<void>
}): React.JSX.Element {
  const t = useTranslate()
  const { hostRules } = useWorkspaceCleanupHostRules(hostScope.target, settings, updateSettings)
  return (
    <SettingsGroup title={t('auto.components.settings.worktrees.cleanup', 'Cleanup')}>
      <SettingsNavigationRow
        title={t('components.settings.workspaceCleanup.title', 'Workspace Cleanup')}
        description={t(
          'auto.components.settings.worktrees.cleanupDescription',
          'Remove merged, unchanged or inactive worktrees. Coto checks for unsaved work first.'
        )}
        value={
          hostRules.state === 'ready'
            ? formatWorkspaceCleanupRuleSummary(hostRules.rules, t)
            : undefined
        }
        onClick={() =>
          useAppStore.getState().openSettingsTarget({ pane: 'workspace-cleanup', repoId: null })
        }
      />
    </SettingsGroup>
  )
}
