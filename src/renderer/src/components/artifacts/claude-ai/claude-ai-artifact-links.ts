import { useAppStore } from '@/store'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'

export const CLAUDE_AI_ARTIFACT_GALLERY_URL = 'https://claude.ai/code/artifacts'

/** Opens a claude.ai page in the workspace browser, whose session keeps the claude.ai sign-in, and leaves the page to show it. */
export function openClaudeAiPage(url: string): void {
  if (openAppHttpLink(url, { destination: 'orca' }) === 'orca-browser') {
    useAppStore.getState().closeArtifactsPage()
  }
}
