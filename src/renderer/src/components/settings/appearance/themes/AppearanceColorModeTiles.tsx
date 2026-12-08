import { useId } from 'react'
import type { GlobalSettings } from '../../../../../../shared/settings/global-settings-types'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { SettingsChoiceTile } from '../../form-controls/SettingsChoiceTile'

type ColorMode = GlobalSettings['theme']

/** System, Light or Dark as cards; the Light theme and Dark theme slots pick each mode's colors. */
export function AppearanceColorModeTiles({
  label,
  settings,
  updateSettings,
  applyTheme
}: {
  label: string
  settings: GlobalSettings
  updateSettings: (updates: Partial<GlobalSettings>) => void
  applyTheme: (theme: ColorMode) => void
}): React.JSX.Element {
  const t = useTranslate()
  const name = useId()
  const choose = (theme: ColorMode): void => {
    updateSettings({ theme })
    applyTheme(theme)
  }
  const modes: {
    value: ColorMode
    title: string
    description: string
    preview: React.ReactNode
  }[] = [
    {
      value: 'system',
      title: t('auto.components.settings.AppearancePane.fb0e0b4453', 'System'),
      description: t(
        'auto.components.settings.appearanceColorMode.systemDescription',
        'Follows your computer.'
      ),
      preview: (
        <div className="flex h-full overflow-hidden rounded-md">
          <ModePreview mode="light" className="rounded-none border-r-0" />
          <ModePreview mode="dark" className="rounded-none border-l-0" />
        </div>
      )
    },
    {
      value: 'light',
      title: t('auto.components.settings.AppearancePane.fd89b5487c', 'Light'),
      description: t(
        'auto.components.settings.appearanceColorMode.lightDescription',
        'Always light.'
      ),
      preview: <ModePreview mode="light" />
    },
    {
      value: 'dark',
      title: t('auto.components.settings.AppearancePane.7d26ccabe8', 'Dark'),
      description: t(
        'auto.components.settings.appearanceColorMode.darkDescription',
        'Always dark.'
      ),
      preview: <ModePreview mode="dark" />
    }
  ]
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-3 gap-3 py-4">
      {modes.map((mode) => (
        <SettingsChoiceTile
          key={mode.value}
          name={name}
          checked={settings.theme === mode.value}
          pending={false}
          previewClassName="h-[92px] p-2"
          title={mode.title}
          description={mode.description}
          preview={mode.preview}
          onSelect={() => choose(mode.value)}
        />
      ))}
    </div>
  )
}

// Why fixed neutrals: the preview shows one mode whatever the app's current theme paints.
const PREVIEW_TONES = {
  light: { frame: 'border-neutral-200 bg-white', rail: 'bg-neutral-100', ink: 'bg-neutral-200' },
  dark: {
    frame: 'border-neutral-800 bg-neutral-950',
    rail: 'bg-neutral-900',
    ink: 'bg-neutral-800'
  }
} as const

function ModePreview({
  mode,
  className
}: {
  mode: 'light' | 'dark'
  className?: string
}): React.JSX.Element {
  const tone = PREVIEW_TONES[mode]
  return (
    <div
      className={cn('flex h-full flex-1 overflow-hidden rounded-md border', tone.frame, className)}
    >
      <div className={cn('flex w-[30%] flex-col gap-1.5 px-2 py-2.5', tone.rail)}>
        <span className={cn('h-1.5 w-3/4 rounded-full', tone.ink)} />
        <span className={cn('h-1.5 w-1/2 rounded-full', tone.ink)} />
        <span className={cn('h-1.5 w-3/5 rounded-full', tone.ink)} />
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-2.5">
        <span className={cn('h-2.5 w-[45%] self-end rounded-full', tone.ink)} />
        <span className={cn('h-1.5 w-4/5 rounded-full', tone.ink)} />
        <span className={cn('h-1.5 w-3/5 rounded-full', tone.ink)} />
      </div>
    </div>
  )
}
