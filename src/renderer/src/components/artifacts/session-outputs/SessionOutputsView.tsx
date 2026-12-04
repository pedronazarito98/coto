import { useMemo, useRef, useState } from 'react'
import { FolderSearch } from 'lucide-react'
import type {
  SessionOutputItem,
  SessionOutputKind
} from '../../../../../shared/session-outputs/session-output-types'
import { useTranslate } from '@/i18n/use-translate'
import { RailPageHeader, RailPageRefreshButton } from '@/components/rail-page/RailPageHeader'
import { RailPageScroll } from '@/components/rail-page/RailPage'
import { RailPageToolbar, RailPageViews } from '@/components/rail-page/RailPageToolbar'
import { ArtifactListSearchField } from '../ArtifactListSearchField'
import { ArtifactsPageErrorBanner } from '../ArtifactsPageStates'
import { ArtifactsPageSkeleton } from '../ArtifactsPageSkeleton'
import { matchesSessionOutputQuery } from './session-output-display'
import { SessionOutputCard } from './SessionOutputCard'
import { SessionOutputDetailSheet } from './SessionOutputDetailSheet'
import { clearSessionOutputPreviews, useSessionOutputs } from './use-session-outputs'

type KindFilter = 'all' | SessionOutputKind

export function SessionOutputsView({ nav }: { nav: React.ReactNode }): React.JSX.Element {
  const t = useTranslate()
  const { items, loading, error, refresh } = useSessionOutputs()
  const [kind, setKind] = useState<KindFilter>('all')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<SessionOutputItem | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const [now] = useState(() => Date.now())

  const countOf = (filter: KindFilter): number | null =>
    items ? items.filter((item) => filter === 'all' || item.kind === filter).length : null
  const visible = useMemo(
    () =>
      (items ?? []).filter(
        (item) => (kind === 'all' || item.kind === kind) && matchesSessionOutputQuery(item, query)
      ),
    [items, kind, query]
  )

  return (
    <>
      <RailPageHeader
        title={t('auto.components.artifacts.ArtifactsPage.title', 'Artifacts')}
        count={items ? items.length : null}
        scope={nav}
        actions={
          <RailPageRefreshButton
            label={t('auto.components.artifacts.ArtifactsPage.refresh', 'Refresh')}
            busy={loading}
            onRefresh={() => {
              clearSessionOutputPreviews()
              refresh()
            }}
          />
        }
      />
      <RailPageToolbar
        start={
          <RailPageViews<KindFilter>
            label={t('auto.components.artifacts.SessionOutputs.kinds', 'Kind')}
            hideCountsWhenNarrow
            value={kind}
            onValueChange={setKind}
            items={[
              {
                value: 'all',
                label: t('auto.components.artifacts.SessionOutputs.all', 'All'),
                count: countOf('all')
              },
              {
                value: 'image',
                label: t('auto.components.artifacts.SessionOutputs.images', 'Images'),
                count: countOf('image')
              },
              {
                value: 'markdown',
                label: t('auto.components.artifacts.SessionOutputs.docs', 'Docs'),
                count: countOf('markdown')
              },
              {
                value: 'html',
                label: t('auto.components.artifacts.SessionOutputs.html', 'HTML'),
                count: countOf('html')
              },
              {
                value: 'claude-artifact',
                label: t('auto.components.artifacts.SessionOutputs.claudeArtifacts', 'Claude.ai'),
                count: countOf('claude-artifact')
              }
            ]}
          />
        }
        end={
          <ArtifactListSearchField
            inputRef={searchRef}
            query={query}
            onQueryChange={setQuery}
            onClear={() => setQuery('')}
            className="w-56"
          />
        }
      />
      {error ? (
        <ArtifactsPageErrorBanner error={error} loading={loading} onRetry={refresh} />
      ) : null}
      {items === null ? (
        <ArtifactsPageSkeleton />
      ) : visible.length === 0 ? (
        <div className="flex min-h-72 flex-1 flex-col items-center justify-center gap-3 px-5 text-center">
          <FolderSearch className="size-8 text-muted-foreground" />
          <p className="max-w-sm text-xs leading-5 text-muted-foreground">
            {items.length === 0
              ? t(
                  'auto.components.artifacts.SessionOutputs.empty',
                  'Images, Markdown docs, HTML pages and claude.ai artifacts that Claude Code sessions on this computer create will show up here. Sessions on SSH or remote hosts are not included yet.'
                )
              : t(
                  'auto.components.artifacts.SessionOutputs.noMatch',
                  'Nothing matches this filter.'
                )}
          </p>
        </div>
      ) : (
        <RailPageScroll className="flex-1">
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-3 px-(--rail-page-gutter) py-4">
            {visible.map((item) => (
              <SessionOutputCard
                key={item.id}
                item={item}
                now={now}
                onOpen={() => setSelected(item)}
              />
            ))}
          </ul>
        </RailPageScroll>
      )}
      <SessionOutputDetailSheet item={selected} onClose={() => setSelected(null)} />
    </>
  )
}
