import type React from 'react'

import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { UIZoomControl } from './UIZoomControl'
import { SearchableSetting } from '../section-layout/SearchableSetting'
import { ReduceVisualEffectsSetting } from './ReduceVisualEffectsSetting'
import { getReduceVisualEffectsEntries } from './appearance-reduce-visual-effects-search'
import { SettingsGroupDisclosure } from '../section-layout/SettingsGroupDisclosure'
import { useAppStore } from '../../../store/index'
import { useShortcutKeyComboDetails } from '@/lib/keyboard/useShortcutLabel'
import { ShortcutHintList } from './AppearanceShortcutHintList'
import { FontAutocomplete } from './fonts/FontAutocomplete'
import { SettingsRow, SettingsSwitchRow } from '../form-controls/SettingsFormControls'
import { DEFAULT_APP_FONT_FAMILY } from '../../../../../shared/app-lifecycle/appearance/app-font-family'
import { getTitlebarEntries, getTypographyEntries, getZoomEntries } from './appearance-search'
import { getMenuBarIconEntries, getSystemTrayEntries } from './appearance-system-presence-search'
import { SHOW_UI_LANGUAGE_SETTING } from '@/i18n/supported-languages'
import { useTranslate } from '@/i18n/use-translate'
import { matchesSettingsSearch, normalizeSettingsSearchQuery } from '../search/settings-search'
import { AppearanceLanguageSetting } from './AppearanceLanguageSetting'

type AppearanceInterfaceSectionProps = {
  settings: GlobalSettings
  updateSettings: (updates: Partial<GlobalSettings>) => void
  fontSuggestions: string[]
  isDesktopMac: boolean
  isDesktopWindows: boolean
  onRequestFontSuggestions?: () => void
  forceVisiblePrimary?: boolean
}

export function AppearanceInterfaceSection({
  settings,
  updateSettings,
  fontSuggestions,
  isDesktopMac,
  isDesktopWindows,
  onRequestFontSuggestions,
  forceVisiblePrimary = false
}: AppearanceInterfaceSectionProps): React.JSX.Element {
  const t = useTranslate()
  const searchQuery = useAppStore((state) => state.settingsSearchQuery)
  const isSearching = normalizeSettingsSearchQuery(searchQuery).length > 0
  const zoomInKeyCombos = useShortcutKeyComboDetails('zoom.in')
  const zoomOutKeyCombos = useShortcutKeyComboDetails('zoom.out')
  const menuBarIconEntry = getMenuBarIconEntries({ showMenuBarIcon: true })[0]
  const systemTrayEntry = getSystemTrayEntries({ showSystemTray: true })[0]
  const titlebarEntry = getTitlebarEntries()[0]
  const typographyEntry = getTypographyEntries()[0]
  const zoomEntry = getZoomEntries()[0]
  const reduceVisualEffectsEntry = getReduceVisualEffectsEntries()[0]
  const advancedEntries = [
    ...getTitlebarEntries(),
    ...getReduceVisualEffectsEntries(),
    ...getSystemTrayEntries({ showSystemTray: isDesktopWindows }),
    ...getMenuBarIconEntries({ showMenuBarIcon: isDesktopMac })
  ]
  const showAdvanced = !isSearching || matchesSettingsSearch(searchQuery, advancedEntries)

  return (
    <>
      {SHOW_UI_LANGUAGE_SETTING ? (
        <AppearanceLanguageSetting
          uiLanguage={settings.uiLanguage}
          forceVisible={forceVisiblePrimary}
        />
      ) : null}

      {/* getZoomEntries is empty in paired browsers, where UI zoom is desktop-only. */}
      {zoomEntry ? (
        <SearchableSetting
          title={t('auto.components.settings.AppearancePane.173edfb768', 'UI zoom')}
          description={zoomEntry.description}
          keywords={zoomEntry.keywords}
          forceVisible={forceVisiblePrimary}
        >
          <SettingsRow
            label={t('auto.components.settings.AppearancePane.173edfb768', 'UI zoom')}
            // Explain the shortcut and terminal exception; the zoom buttons already explain scaling.
            description={
              <>
                <ShortcutHintList combos={zoomInKeyCombos} /> /{' '}
                <ShortcutHintList combos={zoomOutKeyCombos} />{' '}
                {t(
                  'auto.components.settings.AppearancePane.ef89200c1f',
                  'when not in a terminal pane.'
                )}
              </>
            }
            control={<UIZoomControl />}
          />
        </SearchableSetting>
      ) : null}

      <SearchableSetting
        title={t('auto.components.settings.AppearancePane.657a7230a2', 'IDE font')}
        description={typographyEntry?.description}
        keywords={typographyEntry?.keywords ?? ['font', 'typeface', 'typography']}
        forceVisible={forceVisiblePrimary}
      >
        <SettingsRow
          label={t('auto.components.settings.AppearancePane.657a7230a2', 'IDE font')}
          control={
            <FontAutocomplete
              value={settings.appFontFamily}
              suggestions={fontSuggestions}
              placeholder={DEFAULT_APP_FONT_FAMILY}
              onRequestSuggestions={onRequestFontSuggestions}
              onChange={(value) =>
                updateSettings({ appFontFamily: value.trim() || DEFAULT_APP_FONT_FAMILY })
              }
            />
          }
        />
      </SearchableSetting>

      {showAdvanced ? (
        <SettingsGroupDisclosure>
          <SearchableSetting
            title={t('auto.components.settings.AppearancePane.8063dd3b6b', 'Titlebar app name')}
            description={titlebarEntry?.description}
            keywords={titlebarEntry?.keywords ?? ['titlebar', 'orca', 'app', 'name']}
          >
            <SettingsSwitchRow
              label={t('auto.components.settings.AppearancePane.8063dd3b6b', 'Titlebar app name')}
              checked={settings.showTitlebarAppName}
              onChange={() =>
                updateSettings({ showTitlebarAppName: !settings.showTitlebarAppName })
              }
            />
          </SearchableSetting>

          <ReduceVisualEffectsSetting
            entry={reduceVisualEffectsEntry}
            enabled={settings.reduceVisualEffects === true}
            updateSettings={updateSettings}
          />

          {isDesktopWindows ? (
            <SearchableSetting
              title={t(
                'auto.components.settings.AppearancePane.95a5581f66',
                'Minimize to tray on close'
              )}
              description={systemTrayEntry?.description}
              keywords={systemTrayEntry?.keywords ?? ['tray', 'minimize', 'close']}
            >
              <SettingsSwitchRow
                label={t(
                  'auto.components.settings.AppearancePane.95a5581f66',
                  'Minimize to tray on close'
                )}
                // Explain the non-obvious platform restriction and keep-running consequence.
                description={t(
                  'auto.components.settings.AppearancePane.b707773a0d',
                  'When enabled, closing the window keeps Coto running in the system tray instead of quitting.'
                )}
                checked={settings.minimizeToTrayOnClose === true}
                onChange={() =>
                  updateSettings({ minimizeToTrayOnClose: !settings.minimizeToTrayOnClose })
                }
              />
            </SearchableSetting>
          ) : null}

          {isDesktopMac ? (
            <SearchableSetting
              title={t('settings.appearance.menuBarIcon.026624e2ec', 'Show menu bar icon')}
              description={menuBarIconEntry?.description}
              keywords={menuBarIconEntry?.keywords ?? ['menu bar', 'status item', 'activity']}
            >
              <SettingsSwitchRow
                label={t('settings.appearance.menuBarIcon.026624e2ec', 'Show menu bar icon')}
                // Hiding the status item preserves Dock activation and close-keeps-running behavior.
                description={t(
                  'settings.appearance.menuBarIcon.description',
                  'Keep an Coto shortcut and activity indicator in the macOS menu bar.'
                )}
                checked={settings.showMenuBarIcon !== false}
                onChange={() =>
                  updateSettings({ showMenuBarIcon: settings.showMenuBarIcon === false })
                }
              />
            </SearchableSetting>
          ) : null}
        </SettingsGroupDisclosure>
      ) : null}
    </>
  )
}
