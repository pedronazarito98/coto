import { mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { GlobalSettings } from '../../../shared/settings/global-settings-types'
import { buildSecondOpinionPrompt } from '../../../shared/diff-tour/second-opinion-review'
import { chooseSecondOpinionReviewer } from '../../../shared/diff-tour/second-opinion-reviewer'
import type {
  SecondOpinionGenerationRequest,
  SecondOpinionGenerationResult
} from '../../../shared/diff-tour/second-opinion-types'
import { getCommitMessageAgentSpec } from '../../../shared/source-control/ai/generation/commit-message-agent-spec'
import type { ResolvedSourceControlAiGenerationParams } from '../../../shared/source-control/ai/source-control-ai-operation-resolution'
import {
  prepareLocalCommitMessageAgentEnv,
  type CommitMessageAgentEnvironmentResolvers
} from '../execution/commit-message-agent-environment'
import { resolveCommitMessageSettings as resolveTextGenerationParams } from '../commit-message-text-generation'
import { cancelLocalGeneration } from '../execution/source-control-generation-lanes'
import { spawnSourceControlAgent } from '../execution/source-control-agent-launch'
import { runGenerationRequest } from '../agent-generation-request'

export type SecondOpinionGenerationDeps = {
  getSettings: () => GlobalSettings
  getAgentEnvResolvers: () => CommitMessageAgentEnvironmentResolvers | undefined
}

// Same isolation as the tour: an empty folder on this computer, never the workspace.
const reviewFolder = (): string => join(tmpdir(), 'orca-diff-tour')

// Many chats can end a turn at once; reviews run one at a time so they never crowd the machine.
let queue: Promise<unknown> = Promise.resolve()
const canceled = new Set<string>()

export function cancelSecondOpinionGeneration(requestId: string): void {
  canceled.add(requestId)
  cancelLocalGeneration('diff-tour', reviewFolder(), requestId)
}

function reviewerParams(
  settings: GlobalSettings,
  workerAgent: string
): { ok: true; params: ResolvedSourceControlAiGenerationParams } | { ok: false; error: string } {
  const sourceControl = resolveTextGenerationParams(settings, undefined, 'commitMessage')
  const reviewer = chooseSecondOpinionReviewer({
    choice: settings.nativeChatSecondOpinionReviewer,
    workerAgent,
    sourceControlAgent: sourceControl.ok ? sourceControl.params.agentId : undefined
  })
  // The Source Control AI pick keeps its model when it is the reviewer; another agent runs its default.
  if (sourceControl.ok && sourceControl.params.agentId === reviewer) {
    return { ok: true, params: sourceControl.params }
  }
  const spec = getCommitMessageAgentSpec(reviewer)
  if (!spec?.runsToolFree) {
    return { ok: false, error: `${reviewer} can't review without tools.` }
  }
  const override = settings.agentCmdOverrides?.[reviewer]?.trim()
  return {
    ok: true,
    params: {
      agentId: reviewer,
      model: spec.defaultModelId,
      ...(override ? { agentCommandOverride: override } : {})
    }
  }
}

async function review(
  request: SecondOpinionGenerationRequest,
  deps: SecondOpinionGenerationDeps
): Promise<SecondOpinionGenerationResult> {
  const resolved = reviewerParams(deps.getSettings(), request.workerAgent)
  if (!resolved.ok) {
    return { status: 'failed', reason: resolved.error }
  }
  const { params } = resolved
  const prepared = await prepareLocalCommitMessageAgentEnv(
    params.agentId,
    deps.getAgentEnvResolvers()
  )
  if (!prepared.ok) {
    return { status: 'failed', reason: prepared.error }
  }
  const cwd = reviewFolder()
  await mkdir(cwd, { recursive: true })
  // 'diff-tour' runs the agent with no tools: the diff is untrusted text.
  const result = await runGenerationRequest({
    params,
    prompt: buildSecondOpinionPrompt(request.hunks, request.language),
    target: {
      kind: 'local',
      cwd,
      laneId: request.requestId,
      ...(prepared.env ? { env: prepared.env } : {})
    },
    operation: 'diff-tour',
    spawnAgent: spawnSourceControlAgent
  })
  if (!result.success) {
    return result.canceled ? { status: 'canceled' } : { status: 'failed', reason: result.error }
  }
  return {
    status: 'generated',
    rawOutput: result.rawOutput,
    reviewerLabel:
      result.agentLabel ??
      (params.agentId === 'custom'
        ? undefined
        : getCommitMessageAgentSpec(params.agentId)?.label) ??
      params.agentId
  }
}

/** Asks a tool-free agent other than the worker to review a turn's hunks. */
export function generateSecondOpinion(
  request: SecondOpinionGenerationRequest,
  deps: SecondOpinionGenerationDeps
): Promise<SecondOpinionGenerationResult> {
  if (request.hunks.length === 0) {
    return Promise.resolve({ status: 'failed', reason: 'No hunks to review.' })
  }
  const run = queue.then(async (): Promise<SecondOpinionGenerationResult> =>
    canceled.delete(request.requestId) ? { status: 'canceled' } : review(request, deps)
  )
  queue = run.catch(() => undefined)
  return run.finally(() => canceled.delete(request.requestId))
}
