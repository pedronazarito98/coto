import { useMemo } from 'react'
import type { DashboardCard } from '../../../../shared/agent-status/presentation/dashboard-snapshot'
import { useLiveDashboardSnapshot } from '../dashboard/snapshot/useLiveDashboardSnapshot'
import { homeSessionState } from '../home/home-session-state'

const STATE_RANK = { attention: 0, working: 1, unread: 2, failed: 3, done: 4, idle: 5 } as const

/** The agent session per linked PR (`repoId#number`), preferring the one that needs you or is working. */
export function usePullRequestSessions(): ReadonlyMap<string, DashboardCard> {
  const snapshot = useLiveDashboardSnapshot()
  return useMemo(() => {
    const byPullRequest = new Map<string, DashboardCard>()
    for (const card of snapshot.cards) {
      // Subagents ride along on their parent's card.
      if (!card.review || card.parentPaneKey) {
        continue
      }
      const key = `${card.repoId}#${card.review.number}`
      const current = byPullRequest.get(key)
      if (
        !current ||
        STATE_RANK[homeSessionState(card)] < STATE_RANK[homeSessionState(current)] ||
        (homeSessionState(card) === homeSessionState(current) &&
          card.stateChangedAt > current.stateChangedAt)
      ) {
        byPullRequest.set(key, card)
      }
    }
    return byPullRequest
  }, [snapshot.cards])
}
