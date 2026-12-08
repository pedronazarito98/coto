import { Check, CircleDashed, X } from 'lucide-react'
import type { PRCheckDetail } from '../../../../shared/github/checks/check-types'
import { getBrokenChecks } from '../../../../shared/source-control/checks/pr-checks-fix-prompt'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { formatUiNarrowDuration } from '@/i18n/relative-time-format'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { getCheckDetailsKey } from '@/components/github/pr-check-presentation'
import { HomeRailCard } from '../home/home-card'
import type { PullRequestChecksState } from './use-pull-request-checks'

function checkDuration(check: PRCheckDetail, intlLocale: string): string | null {
  const started = check.startedAt ? Date.parse(check.startedAt) : Number.NaN
  const completed = check.completedAt ? Date.parse(check.completedAt) : Number.NaN
  if (!Number.isFinite(started) || !Number.isFinite(completed) || completed < started) {
    return null
  }
  const seconds = Math.round((completed - started) / 1000)
  if (seconds < 60) {
    return formatUiNarrowDuration(seconds, 'second', intlLocale)
  }
  return `${formatUiNarrowDuration(Math.floor(seconds / 60), 'minute', intlLocale)} ${formatUiNarrowDuration(seconds % 60, 'second', intlLocale)}`
}

function isRunning(check: PRCheckDetail): boolean {
  return check.status !== 'completed'
}

function CheckLine({
  icon,
  name,
  extra
}: {
  icon: React.ReactNode
  name: string
  extra: string | null
}): React.JSX.Element {
  return (
    <div className="flex min-h-7 items-center gap-2 text-[13px]">
      {icon}
      <span className="min-w-0 truncate font-mono text-xs">{name}</span>
      {extra ? (
        <span className="ml-auto shrink-0 text-xs text-muted-foreground">{extra}</span>
      ) : null}
    </div>
  )
}

export function PullRequestPreviewChecks({
  state
}: {
  state: PullRequestChecksState
}): React.JSX.Element {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  const title = t('auto.components.pullRequests.checks.title', 'Checks')
  if (state.status !== 'loaded') {
    return (
      <HomeRailCard title={title}>
        {state.status === 'loading' ? (
          <LoadingSpinner className="size-4" />
        ) : (
          <p className="text-[13px] text-muted-foreground">
            {t('auto.components.pullRequests.checksFailedToLoad', 'Couldn’t load checks.')}
          </p>
        )}
      </HomeRailCard>
    )
  }
  const { checks, failure } = state
  const broken = getBrokenChecks(checks)
  const running = checks.filter((check) => isRunning(check) && !broken.includes(check))
  const passed = checks.filter((check) => !isRunning(check) && !broken.includes(check))
  const summary =
    broken.length > 0
      ? t('auto.components.pullRequests.checksSummaryFailed', '{{failed}} of {{total}} failed', {
          failed: broken.length,
          total: checks.length
        })
      : checks.length > 0
        ? t('auto.components.pullRequests.checksSummaryPassed', '{{passed}} of {{total}} passed', {
            passed: passed.length,
            total: checks.length
          })
        : null
  return (
    <HomeRailCard
      title={title}
      extra={
        summary ? (
          <span className={broken.length > 0 ? 'text-destructive' : undefined}>{summary}</span>
        ) : null
      }
    >
      {checks.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">
          {t('auto.components.pr-check-counts.noChecks', 'No checks found')}
        </p>
      ) : null}
      {broken.map((check, index) => (
        <div key={getCheckDetailsKey(check)} className="flex flex-col gap-1">
          <CheckLine
            icon={<X className="size-3.5 shrink-0 text-destructive" aria-hidden />}
            name={check.name}
            extra={checkDuration(check, intlLocale)}
          />
          {index === 0 && failure ? (
            <pre className="line-clamp-4 rounded-lg bg-destructive/10 px-2.5 py-2 font-mono text-2xs whitespace-pre-wrap text-destructive">
              {failure}
            </pre>
          ) : null}
        </div>
      ))}
      {running.length > 0 ? (
        <CheckLine
          icon={<CircleDashed className="size-3.5 shrink-0 text-status-warning-text" aria-hidden />}
          name={running.map((check) => check.name).join(', ')}
          extra={t('auto.components.pullRequests.checksRunning', '{{count}} running', {
            count: running.length
          })}
        />
      ) : null}
      {passed.length > 0 ? (
        <CheckLine
          icon={<Check className="size-3.5 shrink-0 text-status-success" aria-hidden />}
          name={passed.map((check) => check.name).join(', ')}
          extra={t('auto.components.pullRequests.checksOk', '{{count}} ok', {
            count: passed.length
          })}
        />
      ) : null}
    </HomeRailCard>
  )
}
