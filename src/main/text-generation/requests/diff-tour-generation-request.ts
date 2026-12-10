import { mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildDiffTourPrompt } from '../../../shared/diff-tour/diff-tour-plan'
import type {
  DiffTourGenerationRequest,
  DiffTourGenerationResult
} from '../../../shared/diff-tour/diff-tour-types'
import {
  prepareLocalCommitMessageAgentEnv,
  type CommitMessageAgentEnvironmentResolvers
} from '../execution/commit-message-agent-environment'
import { resolveCommitMessageSettings as resolveTextGenerationParams } from '../commit-message-text-generation'
import { cancelLocalGeneration } from '../execution/source-control-generation-lanes'
import { spawnSourceControlAgent } from '../execution/source-control-agent-launch'
import { runGenerationRequest } from '../agent-generation-request'
import { getCommitMessageAgentSpec } from '../../../shared/source-control/ai/generation/commit-message-agent-spec'

export type DiffTourGenerationDeps = {
  getSettings: () => Parameters<typeof resolveTextGenerationParams>[0]
  getAgentEnvResolvers: () => CommitMessageAgentEnvironmentResolvers | undefined
}

// Every tour runs in one empty folder: the agent reads only the hunks it is given, on this computer,
// so a remote workspace's diff never needs an agent on its host.
const tourFolder = (): string => join(tmpdir(), 'orca-diff-tour')

export function cancelDiffTourGeneration(requestId: string): void {
  cancelLocalGeneration('diff-tour', tourFolder(), requestId)
}

/** Asks the user's source-control agent for a reading order of the given hunks. */
export async function generateDiffTourPlan(
  request: DiffTourGenerationRequest,
  deps: DiffTourGenerationDeps
): Promise<DiffTourGenerationResult> {
  if (request.hunks.length === 0) {
    return { status: 'failed', reason: 'No hunks to order.' }
  }
  const resolved = resolveTextGenerationParams(deps.getSettings(), undefined, 'commitMessage')
  if (!resolved.ok) {
    return { status: 'failed', reason: resolved.error }
  }
  const { params } = resolved
  // The hunks are untrusted repository text: only an agent that runs with no tools may read them,
  // or an injected instruction could make it read local files and send them to its provider.
  const spec = params.agentId === 'custom' ? undefined : getCommitMessageAgentSpec(params.agentId)
  if (!spec?.runsToolFree) {
    return {
      status: 'failed',
      reason: `${spec?.label ?? params.agentId} can't run without tools, which a review tour requires. Choose Claude or Pi in Settings > Source Control > AI.`
    }
  }
  const prepared = await prepareLocalCommitMessageAgentEnv(
    params.agentId,
    deps.getAgentEnvResolvers()
  )
  if (!prepared.ok) {
    return { status: 'failed', reason: prepared.error }
  }
  const cwd = tourFolder()
  await mkdir(cwd, { recursive: true })
  const result = await runGenerationRequest({
    params,
    prompt: buildDiffTourPrompt(request.hunks, request.language),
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
    agentLabel: result.agentLabel ?? params.agentId
  }
}
