import { useState } from 'react'
import { ExternalLink, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { RailPageHeader } from '@/components/rail-page/RailPageHeader'
import { RailPageScroll } from '@/components/rail-page/RailPage'
import { useSessionOutputs } from '../session-outputs/use-session-outputs'
import { SessionOutputRow } from '../session-outputs/SessionOutputRow'
import { CLAUDE_AI_ARTIFACT_GALLERY_URL, openClaudeAiPage } from './claude-ai-artifact-links'

export function ClaudeAiArtifactsView({ nav }: { nav: React.ReactNode }): React.JSX.Element {
  const t = useTranslate()
  const hasWorkspace = useAppStore((state) => Boolean(state.activeWorktreeId))
  const { items } = useSessionOutputs()
  const [now] = useState(() => Date.now())
  const published = (items ?? []).filter((item) => item.kind === 'claude-artifact')

  return (
    <>
      <RailPageHeader
        title={t('auto.components.artifacts.ArtifactsPage.title', 'Artifacts')}
        scope={nav}
      />
      <RailPageScroll className="flex-1">
        <section className="mx-auto flex max-w-xl flex-col items-center gap-3 px-6 py-12 text-center">
          <Sparkles className="size-8 text-muted-foreground" />
          <h2 className="text-sm font-semibold">
            {t('auto.components.artifacts.ClaudeAi.heading', 'Your claude.ai artifacts')}
          </h2>
          <p className="text-xs leading-5 text-muted-foreground">
            {hasWorkspace
              ? t(
                  'auto.components.artifacts.ClaudeAi.copy',
                  'The full gallery opens in Coto’s browser. Sign in to claude.ai there once and Coto keeps you signed in.'
                )
              : t(
                  'auto.components.artifacts.ClaudeAi.copyNoWorkspace',
                  'Open a workspace to view the gallery in Coto’s browser; without one it opens in your default browser.'
                )}
          </p>
          <Button
            type="button"
            size="sm"
            onClick={() => openClaudeAiPage(CLAUDE_AI_ARTIFACT_GALLERY_URL)}
          >
            <ExternalLink className="size-3.5" />
            {t('auto.components.artifacts.ClaudeAi.openGallery', 'Open artifact gallery')}
          </Button>
        </section>
        {published.length > 0 ? (
          <section className="border-t border-border">
            <h3 className="px-(--rail-page-gutter) pt-4 pb-2 text-xs font-medium text-muted-foreground">
              {t(
                'auto.components.artifacts.ClaudeAi.publishedHere',
                'Published from sessions on this computer'
              )}
            </h3>
            <ul>
              {published.map((item) => (
                <SessionOutputRow
                  key={item.id}
                  item={item}
                  now={now}
                  onOpen={() => item.url && openClaudeAiPage(item.url)}
                />
              ))}
            </ul>
          </section>
        ) : null}
      </RailPageScroll>
    </>
  )
}
