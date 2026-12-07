import { useMemo } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { useNow } from '@/lib/window-activity/use-now'
import { Button } from '@/components/ui/button'
import { useLiveDashboardSnapshot } from '@/components/dashboard/snapshot/useLiveDashboardSnapshot'
import { HomeSection } from '@/components/home/home-card'
import { SessionCard } from '@/components/home/HomeSessionCards'

const RECENT_SESSION_LIMIT = 3

/** The project's latest agent sessions, so picking one up is a click instead of a new session. */
export function NewWorkspaceComposerRecentSessions({
  repoId,
  projectName,
  onOpen
}: {
  repoId: string
  projectName: string
  onOpen: () => void
}): React.JSX.Element | null {
  const t = useTranslate()
  const now = useNow(60_000)
  const snapshot = useLiveDashboardSnapshot()
  const cards = useMemo(
    () =>
      snapshot.cards
        .filter((card) => card.repoId === repoId)
        .sort((a, b) => b.stateChangedAt - a.stateChangedAt)
        .slice(0, RECENT_SESSION_LIMIT),
    [repoId, snapshot.cards]
  )
  if (!repoId || cards.length === 0) {
    return null
  }
  return (
    <HomeSection
      title={t('auto.components.newSession.continueIn', 'Continue in {{project}}', {
        project: projectName
      })}
      className="pt-3"
      actions={
        <Button
          type="button"
          variant="ghost-muted"
          size="xs"
          onClick={() => {
            onOpen()
            useAppStore.getState().openHomePage()
          }}
        >
          {t('auto.components.newSession.viewAll', 'View all')}
        </Button>
      }
    >
      <div className="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-3">
        {cards.map((card) => (
          <SessionCard key={card.paneKey} card={card} now={now} onOpen={onOpen} />
        ))}
      </div>
    </HomeSection>
  )
}
