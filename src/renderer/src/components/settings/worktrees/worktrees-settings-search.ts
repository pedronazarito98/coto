import { translate } from '@/i18n/i18n'
import type { SettingsSearchEntry } from '../search/settings-search'
import { translateSearchKeyword } from '../search/settings-search-keywords'

/** The page as a whole; its rows keep their own entries on General, Git and Workspace Cleanup. */
export function getWorktreesSettingsSearchEntries(): SettingsSearchEntry[] {
  return [
    {
      title: translate('auto.components.settings.worktrees.title', 'Worktrees'),
      description: translate(
        'auto.components.settings.worktrees.description',
        'Where new worktrees are created, how their branches start, and when they are cleaned up.'
      ),
      keywords: [
        ...translateSearchKeyword('auto.components.settings.worktrees.search.worktree', 'worktree'),
        ...translateSearchKeyword('auto.components.settings.worktrees.search.branch', 'branch'),
        ...translateSearchKeyword('auto.components.settings.worktrees.search.folder', 'folder')
      ]
    }
  ]
}
