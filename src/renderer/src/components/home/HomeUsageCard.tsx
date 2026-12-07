import { useEffect } from 'react'
import type { ProviderRateLimits } from '../../../../shared/agent-usage/rate-limits/rate-limit-types'
import { getProviderDisplayName } from '../../../../shared/agent-usage/display/usage-provider-windows'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { useNow } from '@/lib/window-activity/use-now'
import { getWindowSections, ProviderIcon } from '../status-bar/usage/provider-usage-panel'
import { formatResetsInCaption } from '../status-bar/usage/usage-reset-caption'
import { UsageBar, UsageValue } from '../status-bar/usage/usage-meter'
import { HomeRailCard } from './home-card'

function ProviderUsage({ limits }: { limits: ProviderRateLimits }): React.JSX.Element | null {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  const display = useAppStore((s) => s.usagePercentageDisplay)
  const now = useNow(60_000)
  const sections = getWindowSections(limits, t).filter((section) => section.window)
  if (sections.length === 0) {
    return null
  }
  const name = getProviderDisplayName(limits.provider)
  return (
    <div className="flex flex-col gap-2.5" aria-label={name}>
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <ProviderIcon provider={limits.provider} size={12} />
        {name}
      </div>
      {sections.map(({ label, window }) =>
        window ? (
          <div key={label} className="flex flex-col gap-1.5">
            <div className="flex items-baseline gap-2 text-[13px]">
              <span className="min-w-0 truncate">{label}</span>
              <UsageValue
                usedPercent={window.usedPercent}
                display={display}
                className="ml-auto shrink-0 font-medium"
              />
            </div>
            <UsageBar
              usedPercent={window.usedPercent}
              display={display}
              tone="health"
              className="h-1.5 w-full"
            />
            {window.resetsAt ? (
              <span className="text-xs text-muted-foreground">
                {formatResetsInCaption(window.resetsAt, now, intlLocale, t)}
              </span>
            ) : null}
          </div>
        ) : null
      )}
    </div>
  )
}

export function HomeUsageCard(): React.JSX.Element {
  const t = useTranslate()
  const claude = useAppStore((s) => s.rateLimits.claude)
  const codex = useAppStore((s) => s.rateLimits.codex)
  const openSettingsPage = useAppStore((s) => s.openSettingsPage)

  useEffect(() => {
    const state = useAppStore.getState()
    if (!state.rateLimits.claude && !state.rateLimits.codex) {
      void state.fetchRateLimits()
    }
  }, [])

  const providers = [claude, codex].filter(
    (limits): limits is ProviderRateLimits =>
      limits !== null && getWindowSections(limits).some((section) => section.window)
  )
  return (
    <HomeRailCard title={t('auto.components.home.usage', 'Usage')}>
      {providers.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">
          {t(
            'auto.components.home.noUsage',
            'Sign in to Claude or Codex to see your plan limits here.'
          )}{' '}
          <button
            type="button"
            className="text-foreground underline-offset-2 hover:underline"
            onClick={() => openSettingsPage()}
          >
            {t('auto.components.home.openAccounts', 'Open settings')}
          </button>
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {providers.map((limits) => (
            <ProviderUsage key={limits.provider} limits={limits} />
          ))}
        </div>
      )}
    </HomeRailCard>
  )
}
