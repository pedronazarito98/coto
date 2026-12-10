import { defineMethod, InvalidArgumentError } from '../../core'
import {
  AutomationBacklogAdd,
  AutomationBacklogItemId
} from '../../../../../shared/rpc-contract/automations/automation-backlog-params'
import { automationBacklog } from '../../../../automations/backlog/automation-backlog-scheduler'

function requireBacklog() {
  const backlog = automationBacklog()
  if (!backlog) {
    throw new InvalidArgumentError('The backlog runs only in the Coto desktop app.')
  }
  return backlog
}

export const AUTOMATION_BACKLOG_METHODS = [
  defineMethod({
    name: 'automation.backlog.status',
    permission: 'workspace',
    params: null,
    handler: async () => requireBacklog().status()
  }),
  defineMethod({
    name: 'automation.backlog.add',
    permission: 'workspace',
    params: AutomationBacklogAdd,
    handler: async (params, { runtime }) => {
      const repo = await runtime.showRepo(params.repo)
      return {
        item: requireBacklog().backlog.add({
          repoId: repo.id,
          prompt: params.prompt,
          ...(params.priority === undefined ? {} : { priority: params.priority })
        })
      }
    }
  }),
  defineMethod({
    name: 'automation.backlog.remove',
    permission: 'workspace',
    params: AutomationBacklogItemId,
    handler: async (params) => ({ removed: requireBacklog().backlog.remove(params.id) })
  }),
  defineMethod({
    name: 'automation.backlog.retry',
    permission: 'workspace',
    params: AutomationBacklogItemId,
    handler: async (params) => {
      const item = requireBacklog().backlog.update(params.id, {
        status: 'queued',
        automationId: undefined,
        runId: undefined,
        startedAt: undefined,
        finishedAt: undefined,
        prUrl: undefined,
        error: undefined
      })
      if (!item) {
        throw new InvalidArgumentError('Backlog item not found.')
      }
      return { item }
    }
  })
]
