import type { TuiAgent } from '../agent-launch/catalog/tui-agent'
import { getCommitMessageAgentSpec } from '../source-control/ai/generation/commit-message-agent-spec'
import type { SecondOpinionReviewerChoice } from './second-opinion-types'

/** Agents whose text runs have no tools at all, the only ones allowed to read an untrusted diff. */
export function secondOpinionReviewerAgents(): TuiAgent[] {
  return (['claude', 'pi'] as const).filter(
    (agent) => getCommitMessageAgentSpec(agent)?.runsToolFree === true
  )
}

export function isSecondOpinionReviewerChoice(
  value: unknown
): value is SecondOpinionReviewerChoice {
  return value === 'auto' || secondOpinionReviewerAgents().some((agent) => agent === value)
}

/**
 * Who reviews a turn: the chosen agent, or with 'auto' a tool-free agent other than the worker,
 * preferring the Source Control AI agent. A Claude worker with no other tool-free agent set up is
 * reviewed by a fresh Claude run, which shares none of the worker's context.
 */
export function chooseSecondOpinionReviewer(input: {
  choice: SecondOpinionReviewerChoice | undefined
  workerAgent: string
  sourceControlAgent: string | undefined
}): TuiAgent {
  const reviewers = secondOpinionReviewerAgents()
  if (input.choice && input.choice !== 'auto' && reviewers.includes(input.choice)) {
    return input.choice
  }
  const worker = input.workerAgent === 'claude-agent-teams' ? 'claude' : input.workerAgent
  const preferred = reviewers.find(
    (agent) => agent === input.sourceControlAgent && agent !== worker
  )
  return preferred ?? (worker === 'claude' ? 'claude' : reviewers[0]!)
}
