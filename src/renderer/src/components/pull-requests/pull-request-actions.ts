import type { DashboardCard } from '../../../../shared/agent-status/presentation/dashboard-snapshot'
import type { GitHubWorkItem } from '../../../../shared/github/work-items/work-item-types'
import type { PRCheckDetail } from '../../../../shared/github/checks/check-types'
import { getBrokenChecks } from '../../../../shared/source-control/checks/pr-checks-fix-prompt'
import { useAppStore } from '@/store'
import { revealDashboardAgent } from '../dashboard/navigation/reveal-dashboard-agent'
import { fixBrokenPullRequestChecks } from '../pull-request-page/checks/fix-launch'

/** The PR (or issue) in Coto's own review page, on the Tasks page. */
export function openWorkItemInCoto(
  item: GitHubWorkItem,
  tab: 'conversation' | 'checks' | 'files' = 'conversation'
): void {
  useAppStore.getState().openTaskPage({
    taskSource: 'github',
    preselectedRepoId: item.repoId,
    openGitHubWorkItem: item,
    openGitHubInitialTab: tab
  })
}

export function openPullRequestSession(card: DashboardCard): void {
  revealDashboardAgent(card)
  const state = useAppStore.getState()
  if (state.activeView === 'pull-requests') {
    state.setActiveView('terminal')
  }
}

/** Starts the configured fix-checks agent; when it needs setup first, the review page's Checks tab takes over. */
export async function sendCheckFailuresToAgent(
  item: GitHubWorkItem,
  checks: PRCheckDetail[],
  setFixing: (fixing: boolean) => void
): Promise<void> {
  await fixBrokenPullRequestChecks({
    targetRepoId: item.repoId,
    fixingChecks: false,
    failedChecks: getBrokenChecks(checks),
    item,
    list: checks,
    setFixingChecks: setFixing,
    setFixChecksComposerPrompt: (prompt) => {
      if (prompt !== null) {
        openWorkItemInCoto(item, 'checks')
      }
    }
  })
}
