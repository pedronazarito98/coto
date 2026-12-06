import { useMemo } from 'react'
import {
  Activity,
  CalendarClock,
  CircleCheck,
  Eye,
  Flag,
  GitMerge,
  MessageCircleQuestion,
  type LucideIcon
} from 'lucide-react'
import type { DashboardCard } from '../../../../shared/agent-status/presentation/dashboard-snapshot'
import { isFolderRepo } from '../../../../shared/repository/repo-kind'
import { useIntlLocale, useTranslate, type Translate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { useAppStore } from '@/store'
import { useNow } from '@/lib/window-activity/use-now'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { HOME_CARD_CLASS, HomeSection } from './home-card'
import { homeSessionState } from './home-session-state'
import { HOME_DAYS, homeDayWindow, type HomeDay } from './home-day-window'
import { useHomeDayFeed, type HomeDayItem, type HomeDayItemKind } from './use-home-day-feed'

type SessionLineKind = 'sessionsDone' | 'sessionsWorking' | 'sessionsWaiting'
type LineKind = HomeDayItemKind | SessionLineKind
type Line = { id: string; kind: LineKind; title: string; detail?: string; onOpen?: () => void }

const LINE_ICON: Record<LineKind, { icon: LucideIcon; className: string }> = {
  merged: { icon: GitMerge, className: 'text-muted-foreground' },
  review: { icon: Eye, className: 'text-muted-foreground' },
  jiraDone: { icon: CircleCheck, className: 'text-status-success' },
  jiraDue: { icon: Flag, className: 'text-agent-question-text' },
  automation: { icon: CalendarClock, className: 'text-muted-foreground' },
  sessionsDone: { icon: CircleCheck, className: 'text-status-success' },
  sessionsWorking: { icon: Activity, className: 'text-status-warning-text' },
  sessionsWaiting: { icon: MessageCircleQuestion, className: 'text-agent-question-text' }
}

const MAX_LINES = 6

function dayLabel(day: HomeDay, t: Translate): string {
  switch (day) {
    case 'yesterday':
      return t('auto.components.home.day.yesterday', 'Yesterday')
    case 'today':
      return t('auto.components.home.day.today', 'Today')
    case 'tomorrow':
      return t('auto.components.home.day.tomorrow', 'Tomorrow')
  }
}

function sessionLines(cards: DashboardCard[], now: number, day: HomeDay, t: Translate): Line[] {
  if (day === 'tomorrow') {
    return []
  }
  const { start, end } = homeDayWindow(now, day)
  const finished = cards.filter(
    (card) => card.finishedAt !== null && card.finishedAt >= start && card.finishedAt < end
  ).length
  const lines: Line[] = []
  if (day === 'today') {
    const working = cards.filter((card) => homeSessionState(card) === 'working').length
    const waiting = cards.filter((card) => homeSessionState(card) === 'attention').length
    if (waiting > 0) {
      lines.push({
        id: 'waiting',
        kind: 'sessionsWaiting',
        title: t('auto.components.home.day.sessionsWaiting', '{{count}} sessions waiting for you', {
          count: waiting,
          defaultValue_one: '{{count}} session waiting for you'
        })
      })
    }
    if (working > 0) {
      lines.push({
        id: 'working',
        kind: 'sessionsWorking',
        title: t('auto.components.home.day.sessionsWorking', '{{count}} sessions in progress', {
          count: working,
          defaultValue_one: '{{count}} session in progress'
        })
      })
    }
  }
  if (finished > 0) {
    lines.push({
      id: 'done',
      kind: 'sessionsDone',
      title: t('auto.components.home.day.sessionsDone', '{{count}} sessions finished', {
        count: finished,
        defaultValue_one: '{{count}} session finished'
      })
    })
  }
  return lines
}

function feedLine(item: HomeDayItem, timeFormat: Intl.DateTimeFormat): Line {
  const openAutomations = (): void => useAppStore.getState().openAutomationsPage()
  return {
    id: item.id,
    kind: item.kind,
    title: item.title,
    detail: item.at !== undefined ? timeFormat.format(item.at) : item.detail,
    onOpen: item.url
      ? () => openAppHttpLink(item.url ?? '')
      : item.kind === 'automation'
        ? openAutomations
        : undefined
  }
}

function DayLine({ line }: { line: Line }): React.JSX.Element {
  const { icon: Icon, className } = LINE_ICON[line.kind]
  const content = (
    <>
      <Icon className={cn('size-3.5 shrink-0', className)} aria-hidden />
      <span className="min-w-0 flex-1 truncate">{line.title}</span>
      {line.detail ? (
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{line.detail}</span>
      ) : null}
    </>
  )
  return (
    <li>
      {line.onOpen ? (
        <button
          type="button"
          onClick={line.onOpen}
          className="-mx-1.5 flex w-[calc(100%+0.75rem)] items-center gap-2 rounded-md px-1.5 py-1 text-left text-[13px] transition-colors hover:bg-accent"
        >
          {content}
        </button>
      ) : (
        <div className="flex items-center gap-2 py-1 text-[13px]">{content}</div>
      )}
    </li>
  )
}

export function HomeDaySection({ cards }: { cards: DashboardCard[] }): React.JSX.Element {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  const now = useNow(60_000)
  const repos = useAppStore((s) => s.repos)
  const gitRepos = useMemo(() => repos.filter((repo) => !isFolderRepo(repo)), [repos])
  const feed = useHomeDayFeed(gitRepos, now)
  const dateFormat = new Intl.DateTimeFormat(intlLocale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  })
  const timeFormat = new Intl.DateTimeFormat(intlLocale, { hour: '2-digit', minute: '2-digit' })

  return (
    <HomeSection title={t('auto.components.home.day.title', 'Your day')}>
      <div className="grid grid-cols-1 gap-3 @min-[48rem]/rail-page:grid-cols-3">
        {HOME_DAYS.map((day) => {
          const lines = [
            ...sessionLines(cards, now, day, t),
            ...feed.items[day].map((item) => feedLine(item, timeFormat))
          ]
          const hidden = lines.length - MAX_LINES
          return (
            <article
              key={day}
              aria-label={dayLabel(day, t)}
              className={cn(HOME_CARD_CLASS, 'flex min-w-0 flex-col gap-2 p-4')}
            >
              <header className="flex items-baseline gap-2">
                <h3 className="text-sm font-semibold">{dayLabel(day, t)}</h3>
                <span className="ml-auto text-xs text-muted-foreground first-letter:uppercase">
                  {dateFormat.format(homeDayWindow(now, day).start)}
                </span>
              </header>
              {lines.length === 0 ? (
                feed.loading ? (
                  <LoadingSpinner className="size-4" />
                ) : (
                  <p className="text-[13px] text-muted-foreground">
                    {day === 'tomorrow'
                      ? t('auto.components.home.day.nothingPlanned', 'Nothing scheduled.')
                      : t('auto.components.home.day.nothingDone', 'Nothing recorded.')}
                  </p>
                )
              ) : (
                <ul className="flex flex-col">
                  {lines.slice(0, MAX_LINES).map((line) => (
                    <DayLine key={line.id} line={line} />
                  ))}
                </ul>
              )}
              {hidden > 0 ? (
                <span className="text-xs text-muted-foreground">
                  {t('auto.components.home.day.more', '+{{count}} more', { count: hidden })}
                </span>
              ) : null}
            </article>
          )
        })}
      </div>
    </HomeSection>
  )
}
