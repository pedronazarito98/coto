import { CircleAlert, GitPullRequestDraft, Loader2, Plus, CircleCheck } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { useNow } from '@/lib/window-activity/use-now'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { Button } from '@/components/ui/button'
import type { AutomationBacklogItem } from '../../../../shared/automations/backlog/automation-backlog-types'
import {
  automationBacklogItemTitle,
  normalizeAutomationBacklogSettings
} from '../../../../shared/automations/backlog/automation-backlog-types'
import {
  retryAutomationBacklogItem,
  useAutomationBacklogStatus
} from '../automations/backlog/automation-backlog-client'
import { openAutomationBacklogDialog } from '../automations/backlog/AutomationBacklogDialog'
import { HomeRailCard } from './home-card'

/** "Last night" reaches back far enough to cover a night window and the morning after it. */
const SUMMARY_WINDOW_MS = 18 * 60 * 60_000

function FinishedRow({ item }: { item: AutomationBacklogItem }): React.JSX.Element {
  const t = useTranslate()
  const title = automationBacklogItemTitle(item)
  if (item.status === 'failed') {
    return (
      <li className="flex items-start gap-2 py-1.5">
        <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px]">{title}</span>
          <span className="block truncate text-xs text-muted-foreground" title={item.error}>
            {item.error ?? t('auto.components.home.backlog.failed', 'Failed')}
          </span>
        </span>
        <Button
          variant="ghost"
          size="xs"
          className="shrink-0"
          onClick={() => void retryAutomationBacklogItem(item.id)}
        >
          {t('auto.components.home.backlog.retry', 'Queue again')}
        </Button>
      </li>
    )
  }
  if (!item.prUrl) {
    return (
      <li className="flex items-start gap-2 py-1.5">
        <CircleCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px]">{title}</span>
          <span className="block text-xs text-muted-foreground">
            {t('auto.components.home.backlog.noPr', 'Finished without a pull request')}
          </span>
        </span>
      </li>
    )
  }
  const prUrl = item.prUrl
  return (
    <li>
      <button
        type="button"
        onClick={(event) => openAppHttpLink(prUrl, { event })}
        className="-mx-2 flex w-[calc(100%+1rem)] items-start gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent"
      >
        <GitPullRequestDraft className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px]">{title}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {prUrl.replace('https://github.com/', '')}
          </span>
        </span>
      </button>
    </li>
  )
}

export function HomeBacklogCard(): React.JSX.Element {
  const t = useTranslate()
  const status = useAutomationBacklogStatus()
  const settings = useAppStore((s) => s.settings)
  const openSettingsTarget = useAppStore((s) => s.openSettingsTarget)
  const openSettingsPage = useAppStore((s) => s.openSettingsPage)
  const now = useNow(60_000)
  const enabled = normalizeAutomationBacklogSettings(settings?.automationBacklog).enabled
  const items = status?.items ?? []
  const queued = items.filter((item) => item.status === 'queued').length
  const running = items.filter((item) => item.status === 'running')
  const finished = items
    .filter((item) => item.finishedAt && now - item.finishedAt <= SUMMARY_WINDOW_MS)
    .sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0))
  const prCount = finished.filter((item) => item.prUrl).length
  const failedCount = finished.filter((item) => item.status === 'failed').length

  return (
    <HomeRailCard
      title={t('auto.components.home.backlog.title', 'Backlog')}
      extra={
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={t('auto.components.home.backlog.add', 'Add to backlog')}
          onClick={() => openAutomationBacklogDialog()}
        >
          <Plus />
        </Button>
      }
    >
      {finished.length > 0 ? (
        <div className="flex flex-col gap-1">
          <p className="text-xs text-muted-foreground">
            {t(
              'auto.components.home.backlog.summary',
              'Last night: {{ran}} ran · {{prs}} pull requests · {{failed}} failed',
              { ran: finished.length, prs: prCount, failed: failedCount }
            )}
          </p>
          <ul className="flex flex-col">
            {finished.map((item) => (
              <FinishedRow key={item.id} item={item} />
            ))}
          </ul>
        </div>
      ) : null}
      {running.map((item) => (
        <div key={item.id} className="flex items-center gap-2 text-[13px]">
          <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" aria-hidden />
          <span className="min-w-0 truncate">{automationBacklogItemTitle(item)}</span>
        </div>
      ))}
      <p className="text-[13px] text-muted-foreground">
        {queued > 0
          ? t('auto.components.home.backlog.queued', '{{count}} in the queue', { count: queued })
          : finished.length === 0 && running.length === 0
            ? t(
                'auto.components.home.backlog.empty',
                'Queue small tasks to run on quota that would otherwise be lost.'
              )
            : null}
        {enabled ? null : (
          <>
            {' '}
            <button
              type="button"
              className="text-foreground underline-offset-2 hover:underline"
              onClick={() => {
                openSettingsTarget({ pane: 'automations', repoId: null })
                openSettingsPage()
              }}
            >
              {t('auto.components.home.backlog.turnOn', 'Turn on in settings')}
            </button>
          </>
        )}
      </p>
    </HomeRailCard>
  )
}
