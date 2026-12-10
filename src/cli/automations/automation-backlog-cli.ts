import type { AutomationBacklogItem } from '../../shared/automations/backlog/automation-backlog-types'
import { automationBacklogItemTitle } from '../../shared/automations/backlog/automation-backlog-types'
import type { CommandHandler } from '../dispatch/dispatch'
import { getOptionalStringFlag, getRequiredStringFlag } from '../arguments/flags'
import { printResult } from '../output/command-result-output'
import { RuntimeClientError } from '../runtime/connection/types'

function formatItem(item: AutomationBacklogItem): string {
  const outcome = item.prUrl ?? item.error ?? ''
  return [
    item.id,
    item.status,
    String(item.priority ?? 0),
    automationBacklogItemTitle(item),
    outcome
  ]
    .filter(Boolean)
    .join('  ')
}

function parsePriority(value: string | undefined): number | undefined {
  if (value === undefined) {
    return undefined
  }
  const priority = Number(value)
  if (!Number.isInteger(priority)) {
    throw new RuntimeClientError('invalid_argument', '--priority must be a whole number.')
  }
  return priority
}

export const BACKLOG_HANDLERS: Record<string, CommandHandler> = {
  'backlog add': async ({ flags, client, json }) => {
    const priority = parsePriority(getOptionalStringFlag(flags, 'priority'))
    const result = await client.call<{ item: AutomationBacklogItem }>('automation.backlog.add', {
      repo: getRequiredStringFlag(flags, 'repo'),
      prompt: getRequiredStringFlag(flags, 'prompt'),
      ...(priority === undefined ? {} : { priority })
    })
    printResult(result, json, ({ item }) => `Queued ${formatItem(item)}`)
  },
  'backlog list': async ({ client, json }) => {
    const result = await client.call<{ items: AutomationBacklogItem[] }>(
      'automation.backlog.status'
    )
    printResult(result, json, ({ items }) =>
      items.length === 0 ? 'The backlog is empty.' : items.map(formatItem).join('\n')
    )
  },
  'backlog remove': async ({ flags, client, json }) => {
    const result = await client.call<{ removed: boolean }>('automation.backlog.remove', {
      id: getRequiredStringFlag(flags, 'id')
    })
    printResult(result, json, ({ removed }) => (removed ? 'Removed.' : 'No such backlog item.'))
  }
}
