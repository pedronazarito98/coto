import { createLocalizedCatalog } from '@/i18n/localized-catalog'
import { translate } from '@/i18n/i18n'
import { translateSearchKeyword } from '../search/settings-search-keywords'

export const getAutomationsSettingsSearchEntries = createLocalizedCatalog(() => [
  {
    title: translate('auto.components.settings.automations.d92f253d2d', 'Show automations button'),
    description: translate(
      'auto.components.settings.automations.showButtonDescription',
      'Show the Automations shortcut in the sidebar.'
    ),
    keywords: [
      ...translateSearchKeyword(
        'auto.components.settings.automations.keywordAutomations',
        'automations'
      ),
      ...translateSearchKeyword('auto.components.settings.automations.keywordSchedule', 'schedule'),
      ...translateSearchKeyword('auto.components.settings.automations.keywordAgent', 'agent'),
      ...translateSearchKeyword('auto.components.settings.automations.keywordRuns', 'runs')
    ]
  },
  {
    title: translate('auto.components.settings.automations.backlog.enabled', 'Run the backlog'),
    description: translate(
      'auto.components.settings.automations.backlog.description',
      'Small tasks that run on quota that would otherwise be lost. Each item gets a fresh worktree and ends in a draft pull request.'
    ),
    keywords: [
      ...translateSearchKeyword('auto.components.settings.automations.keywordBacklog', 'backlog'),
      ...translateSearchKeyword('auto.components.settings.automations.keywordQuota', 'quota'),
      ...translateSearchKeyword('auto.components.settings.automations.keywordNight', 'night')
    ]
  }
])
