import type { Store } from '../persistence/loading-store/store'
import type { CommitMessageAgentEnvironmentResolvers } from '../text-generation/execution/commit-message-agent-environment'
import type { IpcHandleRegistrar } from './lazy-ipc-handle-group'
import {
  cancelDiffTourGeneration,
  generateDiffTourPlan
} from '../text-generation/requests/diff-tour-generation-request'
import type {
  DiffTourGenerationRequest,
  DiffTourGenerationResult,
  DiffTourPromptHunk
} from '../../shared/diff-tour/diff-tour-types'
import { DIFF_TOUR_PROMPT_HUNK_LIMIT } from '../../shared/diff-tour/diff-tour-hunks'

const MAX_REQUEST_CHARS = 400_000

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isPromptHunk(value: unknown): value is DiffTourPromptHunk {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.path === 'string' &&
    typeof value.patch === 'string' &&
    typeof value.added === 'number' &&
    typeof value.removed === 'number'
  )
}

function validRequest(args: unknown): DiffTourGenerationRequest | null {
  if (
    !isRecord(args) ||
    typeof args.requestId !== 'string' ||
    typeof args.language !== 'string' ||
    !Array.isArray(args.hunks) ||
    args.hunks.length > DIFF_TOUR_PROMPT_HUNK_LIMIT
  ) {
    return null
  }
  const hunks = args.hunks.filter(isPromptHunk)
  if (hunks.length !== args.hunks.length) {
    return null
  }
  const size = hunks.reduce((sum, hunk) => sum + hunk.patch.length + hunk.path.length, 0)
  return size > MAX_REQUEST_CHARS
    ? null
    : { requestId: args.requestId, language: args.language.slice(0, 35), hunks }
}

export function registerDiffTourHandlers(
  store: Store,
  agentEnvResolvers: CommitMessageAgentEnvironmentResolvers | undefined,
  ipc: IpcHandleRegistrar
): void {
  ipc.handle(
    'diffTour:generatePlan',
    (_event, args: unknown): Promise<DiffTourGenerationResult> => {
      const request = validRequest(args)
      if (!request) {
        return Promise.resolve({ status: 'failed', reason: 'Invalid review tour request.' })
      }
      return generateDiffTourPlan(request, {
        getSettings: () => store.getSettings(),
        getAgentEnvResolvers: () => agentEnvResolvers
      })
    }
  )
  ipc.handle('diffTour:cancel', (_event, requestId: unknown) => {
    if (typeof requestId === 'string') {
      cancelDiffTourGeneration(requestId)
    }
  })
}
