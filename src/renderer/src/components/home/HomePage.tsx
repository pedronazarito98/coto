import { useEffect, useMemo } from 'react'
import { Plus } from 'lucide-react'
import { useIntlLocale, useTranslate, type Translate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { useAppStore } from '@/store'
import { useNow } from '@/lib/window-activity/use-now'
import { RailPage, RailPageScroll } from '@/components/rail-page/RailPage'
import { RailPageHeader } from '@/components/rail-page/RailPageHeader'
import { useLiveDashboardSnapshot } from '../dashboard/snapshot/useLiveDashboardSnapshot'
import { HOME_CARD_CLASS } from './home-card'
import { homeSessionState } from './home-session-state'
import { HomeNeedsYou, HomeSessions } from './HomeSessionCards'
import { HomeJiraSection } from './HomeJiraSection'
import { HomeDaySection } from './HomeDaySection'
import { HomePullRequestsCard } from './HomePullRequestsCard'
import { HomeUsageCard } from './HomeUsageCard'

function greeting(hour: number, t: Translate): string {
  if (hour < 12) {
    return t('auto.components.home.goodMorning', 'Good morning')
  }
  if (hour < 18) {
    return t('auto.components.home.goodAfternoon', 'Good afternoon')
  }
  return t('auto.components.home.goodEvening', 'Good evening')
}

function HomeGreeting({
  working,
  waiting
}: {
  working: number
  waiting: number
}): React.JSX.Element {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  const openModal = useAppStore((s) => s.openModal)
  const now = new Date(useNow(60_000))
  const date = new Intl.DateTimeFormat(intlLocale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  }).format(now)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-semibold tracking-tight">{greeting(now.getHours(), t)}</h2>
        <p className="text-[13px] text-muted-foreground first-letter:uppercase">
          {date} ·{' '}
          {t(
            'auto.components.home.summary',
            '{{working}} in progress · {{waiting}} waiting for you',
            { working, waiting }
          )}
        </p>
      </div>
      <button
        type="button"
        onClick={() => openModal('new-workspace-composer', { telemetrySource: 'unknown' })}
        className={cn(
          HOME_CARD_CLASS,
          'flex h-12 items-center gap-3 px-4 text-left text-sm text-muted-foreground shadow-xs transition-colors hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
        )}
      >
        <Plus className="size-4 shrink-0" aria-hidden />
        {t('auto.components.home.startSession', 'Start a session…')}
      </button>
    </div>
  )
}

export default function HomePage(): React.JSX.Element {
  const t = useTranslate()
  const closePage = useAppStore((s) => s.closeHomePage)
  const snapshot = useLiveDashboardSnapshot()
  const cards = useMemo(
    () => [...snapshot.cards].sort((a, b) => b.stateChangedAt - a.stateChangedAt),
    [snapshot.cards]
  )
  const attention = cards.filter((card) => homeSessionState(card) === 'attention')
  const others = cards.filter((card) => homeSessionState(card) !== 'attention')
  const working = cards.filter((card) => homeSessionState(card) === 'working').length

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      const target = event.target
      if (
        event.key !== 'Escape' ||
        event.defaultPrevented ||
        (target instanceof HTMLElement && target.closest('[role="dialog"]'))
      ) {
        return
      }
      event.preventDefault()
      closePage()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [closePage])

  return (
    <RailPage as="main" tabIndex={-1} className="outline-none">
      <RailPageHeader
        title={t('auto.components.sidebar.SidebarNav.home', 'Home')}
        close={{
          label: t('auto.components.home.close', 'Close Home'),
          tooltip: t('auto.components.home.close', 'Close Home'),
          onClose: closePage
        }}
      />
      <RailPageScroll className="scrollbar-sleek min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-[76rem] flex-col gap-8 px-(--rail-page-gutter) py-8 @min-[64rem]/rail-page:flex-row">
          <div className="flex min-w-0 flex-1 flex-col gap-8">
            <HomeGreeting working={working} waiting={attention.length} />
            <HomeNeedsYou cards={attention} />
            <HomeSessions cards={others} />
            <HomeJiraSection />
            <HomeDaySection cards={cards} />
          </div>
          <aside className="flex w-full shrink-0 flex-col gap-3 @min-[64rem]/rail-page:w-75">
            <HomeUsageCard />
            <HomePullRequestsCard />
          </aside>
        </div>
      </RailPageScroll>
    </RailPage>
  )
}
