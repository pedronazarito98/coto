import type { AutomationRun } from '../../../shared/automations/history/automation-run'

/** Every backlog run ends in a draft PR, so the morning summary has something to review. */
export function automationBacklogRunPrompt(prompt: string): string {
  return [
    prompt.trim(),
    '',
    '---',
    'You are running unattended from Coto’s backlog, in a fresh worktree made for this task.',
    'Keep the change small and focused on the task above. When it is done, commit it, push the branch',
    'and open a draft pull request with `gh pr create --draft`. Finish your reply with the pull request',
    'URL on its own line. If you cannot finish, say why in one sentence and open no pull request.'
  ].join('\n')
}

const PULL_REQUEST_URL = /https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+/g

/** The last PR link the agent printed, as the prompt asks it to. */
export function automationBacklogRunPullRequestUrl(
  run: Pick<AutomationRun, 'outputSnapshot'>
): string | null {
  const matches = run.outputSnapshot?.content.match(PULL_REQUEST_URL)
  return matches?.at(-1) ?? null
}
