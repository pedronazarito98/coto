import { useEffect, useState } from 'react'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { RailPage } from '@/components/rail-page/RailPage'
import { RailPageNav } from '@/components/rail-page/RailPageToolbar'
import { OrcaCloudArtifactsView } from './OrcaCloudArtifactsView'
import { ClaudeAiArtifactsView } from './claude-ai/ClaudeAiArtifactsView'
import { SessionOutputsView } from './session-outputs/SessionOutputsView'

type ArtifactsTab = 'sessions' | 'claude' | 'orca'

// Survives closing the page so it reopens where the user left it.
let lastTab: ArtifactsTab = 'sessions'

function rememberTab(next: ArtifactsTab): void {
  lastTab = next
}

function isTypingTarget(target: EventTarget | null): target is HTMLElement {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  )
}

/** Esc leaves the page unless a field or an open overlay owns it; the Orca tab keeps its own handling. */
function useEscapeClosesPage(enabled: boolean, closePage: () => void): void {
  useEffect(() => {
    if (!enabled) {
      return
    }
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key !== 'Escape' || event.defaultPrevented) {
        return
      }
      if (isTypingTarget(event.target)) {
        event.preventDefault()
        event.target.blur()
        return
      }
      if (
        document.querySelector(
          '[role="dialog"][data-state="open"], [role="menu"][data-state="open"]'
        )
      ) {
        return
      }
      event.preventDefault()
      closePage()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enabled, closePage])
}

export default function ArtifactsPage(): React.JSX.Element {
  const t = useTranslate()
  const closePage = useAppStore((state) => state.closeArtifactsPage)
  const [tab, setTabState] = useState<ArtifactsTab>(lastTab)
  const setTab = (next: ArtifactsTab): void => {
    rememberTab(next)
    setTabState(next)
  }
  useEscapeClosesPage(tab !== 'orca', closePage)

  const nav = (
    <RailPageNav
      label={t('auto.components.artifacts.ArtifactsPage.tabs', 'Artifact sources')}
      items={[
        {
          key: 'sessions',
          label: t('auto.components.artifacts.ArtifactsPage.tabSessions', 'Sessions'),
          current: tab === 'sessions',
          onSelect: () => setTab('sessions')
        },
        {
          key: 'claude',
          label: t('auto.components.artifacts.ArtifactsPage.tabClaude', 'Claude.ai'),
          current: tab === 'claude',
          onSelect: () => setTab('claude')
        },
        {
          key: 'orca',
          label: t('auto.components.artifacts.ArtifactsPage.tabOrca', 'Shared links'),
          current: tab === 'orca',
          onSelect: () => setTab('orca')
        }
      ]}
    />
  )

  if (tab === 'orca') {
    return <OrcaCloudArtifactsView nav={nav} />
  }
  return (
    <RailPage as="main" tabIndex={-1} className="outline-none">
      {tab === 'sessions' ? <SessionOutputsView nav={nav} /> : <ClaudeAiArtifactsView nav={nav} />}
    </RailPage>
  )
}
