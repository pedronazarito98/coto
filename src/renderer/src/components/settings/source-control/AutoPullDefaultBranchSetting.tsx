import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { Label } from '../../ui/label'
import { Switch } from '../../ui/switch'
import { SearchableSetting } from '../section-layout/SearchableSetting'
import { translate } from '@/i18n/i18n'
import { useTranslate, type Translate } from '@/i18n/use-translate'

export const AUTO_PULL_DEFAULT_BRANCH_KEYWORDS = [
  'auto pull',
  'pull',
  'fast-forward',
  'default branch',
  'main',
  'master',
  'upstream',
  'up to date'
]

export function getAutoPullDefaultBranchTitle(t: Translate = translate): string {
  return t(
    'auto.components.settings.GitPane.autoPullDefaultBranch',
    'Automatically pull default branch'
  )
}

export function getAutoPullDefaultBranchDescription(t: Translate = translate): string {
  return t(
    'auto.components.settings.GitPane.autoPullDefaultBranchDescription',
    'Fast-forward checkouts on the default branch from their upstream, never merging or rebasing. Coto skips a checkout with local changes, untracked files, local commits, an operation in progress, unsaved editor changes, or a running agent. Each project can override this.'
  )
}

export function AutoPullDefaultBranchSetting({
  settings,
  updateSettings
}: {
  settings: GlobalSettings
  updateSettings: (updates: Partial<GlobalSettings>) => void | Promise<void>
}): React.JSX.Element {
  const t = useTranslate()
  const title = getAutoPullDefaultBranchTitle(t)
  const description = getAutoPullDefaultBranchDescription(t)
  return (
    <SearchableSetting
      title={title}
      description={description}
      keywords={AUTO_PULL_DEFAULT_BRANCH_KEYWORDS}
      className="flex items-center justify-between gap-4 py-3"
    >
      <div className="space-y-0.5">
        <Label>{title}</Label>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <Switch
        aria-label={title}
        checked={settings.autoPullDefaultBranch === true}
        onCheckedChange={(checked) => void updateSettings({ autoPullDefaultBranch: checked })}
      />
    </SearchableSetting>
  )
}
