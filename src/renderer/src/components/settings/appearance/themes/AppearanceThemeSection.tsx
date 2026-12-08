import type React from 'react'
import type { GlobalSettings } from '../../../../../../shared/settings/global-settings-types'
import { useTranslate } from '@/i18n/use-translate'
import { SearchableSetting } from '../../section-layout/SearchableSetting'
import { SettingsRow } from '../../form-controls/SettingsFormControls'
import { SettingsSearchableSelect } from '../../form-controls/SettingsSearchableSelect'
import { translateSearchKeyword } from '../../search/settings-search-keywords'
import { APPEARANCE_EDITOR_THEME_SETTING_ID, getCodeEditorThemeEntries } from '../appearance-search'
import { useIconThemePickerLabels } from '../use-appearance-picker-labels'
import { AppearanceThemeSlotSelect, CodeEditorThemeSelect } from './AppearanceThemeControl'

/** Which colors each mode paints: the app theme, the code editor theme, and file icons. */
export function AppearanceThemeSection({
  settings,
  updateSettings,
  forceVisiblePrimary = false
}: {
  settings: GlobalSettings
  updateSettings: (updates: Partial<GlobalSettings>) => void
  forceVisiblePrimary?: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const iconThemes = useIconThemePickerLabels()
  const pluginIconThemes = iconThemes.themes
  const themeSlots = [
    {
      base: 'light' as const,
      title: t('auto.components.settings.AppearanceInterfaceSection.lightTheme', 'Light theme')
    },
    {
      base: 'dark' as const,
      title: t('auto.components.settings.AppearanceInterfaceSection.darkTheme', 'Dark theme')
    }
  ]
  const editorThemeEntry = getCodeEditorThemeEntries()[0]
  const editorThemeSlots = [
    {
      base: 'light' as const,
      title: t('settings.appearance.editorTheme.light', 'Light editor theme'),
      description: t(
        'settings.appearance.editorTheme.lightDescription',
        'Code editor, diff and notebook colors while the app is light.'
      )
    },
    {
      base: 'dark' as const,
      title: t('settings.appearance.editorTheme.dark', 'Dark editor theme'),
      description: t(
        'settings.appearance.editorTheme.darkDescription',
        'Code editor, diff and notebook colors while the app is dark.'
      )
    }
  ]
  const iconThemeTitle = t(
    'auto.components.settings.AppearanceInterfaceSection.pluginIconTheme.title',
    'Icon theme'
  )

  return (
    <>
      {themeSlots.map((slot) => (
        <SearchableSetting
          key={slot.base}
          title={slot.title}
          description={t(
            'auto.components.settings.AppearanceInterfaceSection.themeSlot.description',
            'App colors for this mode.'
          )}
          keywords={[
            'plugin',
            'theme',
            'terminal',
            slot.base,
            ...translateSearchKeyword(
              'auto.components.settings.appearance.search.matchTerminal',
              'match terminal',
              undefined,
              t
            )
          ]}
          forceVisible={forceVisiblePrimary}
        >
          <SettingsRow
            label={slot.title}
            control={
              <AppearanceThemeSlotSelect
                base={slot.base}
                label={slot.title}
                settings={settings}
                updateSettings={updateSettings}
              />
            }
          />
        </SearchableSetting>
      ))}

      {editorThemeSlots.map((slot) => (
        <SearchableSetting
          key={slot.base}
          // The light row comes first, so it stands for both editor theme rows.
          id={slot.base === 'light' ? APPEARANCE_EDITOR_THEME_SETTING_ID : undefined}
          title={slot.title}
          description={editorThemeEntry?.description}
          keywords={editorThemeEntry?.keywords ?? []}
          forceVisible={forceVisiblePrimary}
        >
          <SettingsRow
            label={slot.title}
            description={slot.description}
            control={
              <CodeEditorThemeSelect
                base={slot.base}
                label={slot.title}
                settings={settings}
                updateSettings={updateSettings}
              />
            }
          />
        </SearchableSetting>
      ))}

      {pluginIconThemes.length > 0 ? (
        <SearchableSetting
          title={iconThemeTitle}
          description={t(
            'auto.components.settings.AppearanceInterfaceSection.pluginIconTheme.description',
            'File and folder icons from an enabled plugin.'
          )}
          keywords={['plugin', 'icon', 'file', 'folder']}
          forceVisible={forceVisiblePrimary}
        >
          <SettingsRow
            label={iconThemeTitle}
            control={
              <SettingsSearchableSelect
                ariaLabel={iconThemeTitle}
                value={
                  pluginIconThemes.find((theme) => theme.id === settings.pluginIconTheme)?.id ??
                  'built-in'
                }
                onValueChange={(value) =>
                  updateSettings({
                    pluginIconTheme:
                      pluginIconThemes.find((theme) => theme.id === value)?.id ?? null
                  })
                }
                searchPlaceholder={t(
                  'auto.components.settings.AppearanceInterfaceSection.pluginIconTheme.search',
                  'Search icon themes…'
                )}
                groups={[
                  {
                    key: 'icon-themes',
                    options: [
                      { value: 'built-in', label: iconThemes.builtIn },
                      ...pluginIconThemes.map((theme) => ({
                        value: theme.id,
                        label: iconThemes.labels.get(theme.id) ?? theme.label
                      }))
                    ]
                  }
                ]}
              />
            }
          />
        </SearchableSetting>
      ) : null}
    </>
  )
}
