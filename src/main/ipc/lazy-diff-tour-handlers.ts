import type { Store } from '../persistence/loading-store/store'
import type { CommitMessageAgentEnvironmentResolvers } from '../text-generation/execution/commit-message-agent-environment'
import { registerLazyIpcHandleGroup } from './lazy-ipc-handle-group'

const DIFF_TOUR_IPC_CHANNELS = [
  'diffTour:generatePlan',
  'diffTour:secondOpinion',
  'diffTour:cancel'
] as const

export function registerLazyDiffTourHandlers(
  store: Store,
  agentEnvResolvers?: CommitMessageAgentEnvironmentResolvers
): void {
  registerLazyIpcHandleGroup(DIFF_TOUR_IPC_CHANNELS, async (ipc) => {
    const { registerDiffTourHandlers } = await import('./diff-tour')
    registerDiffTourHandlers(store, agentEnvResolvers, ipc)
  })
}
