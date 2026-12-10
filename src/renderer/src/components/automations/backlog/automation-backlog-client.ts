import { useEffect, useSyncExternalStore } from 'react'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import { installWindowVisibilityInterval } from '@/lib/window-activity/window-visibility-interval'
import type { AutomationBacklogItem } from '../../../../../shared/automations/backlog/automation-backlog-types'

export type AutomationBacklogStatus = {
  items: AutomationBacklogItem[]
  lastDecision: { pull: number; reason: string } | null
}

const POLL_MS = 30_000
const LOCAL = { kind: 'local' } as const

let status: AutomationBacklogStatus | null = null
const listeners = new Set<() => void>()
let lastReadAt = 0

function publish(next: AutomationBacklogStatus | null): void {
  status = next
  for (const listener of listeners) {
    listener()
  }
}

export async function refreshAutomationBacklog(): Promise<void> {
  lastReadAt = Date.now()
  try {
    publish(
      await callRuntimeRpc<AutomationBacklogStatus>(LOCAL, 'automation.backlog.status', undefined, {
        background: true
      })
    )
  } catch (error) {
    console.warn('[automation-backlog] could not read the backlog', error)
  }
}

export async function addAutomationBacklogItem(input: {
  repoId: string
  prompt: string
  priority?: number
}): Promise<AutomationBacklogItem> {
  const { item } = await callRuntimeRpc<{ item: AutomationBacklogItem }>(
    LOCAL,
    'automation.backlog.add',
    {
      repo: `id:${input.repoId}`,
      prompt: input.prompt,
      ...(input.priority === undefined ? {} : { priority: input.priority })
    }
  )
  await refreshAutomationBacklog()
  return item
}

export async function removeAutomationBacklogItem(id: string): Promise<void> {
  await callRuntimeRpc(LOCAL, 'automation.backlog.remove', { id })
  await refreshAutomationBacklog()
}

export async function retryAutomationBacklogItem(id: string): Promise<void> {
  await callRuntimeRpc(LOCAL, 'automation.backlog.retry', { id })
  await refreshAutomationBacklog()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The desktop's backlog, read while some view shows it; null until the first read. */
export function useAutomationBacklogStatus(): AutomationBacklogStatus | null {
  useEffect(() => {
    // Several views share one read; each keeps it fresh only while mounted.
    const refreshIfStale = (): void => {
      if (Date.now() - lastReadAt >= POLL_MS / 2) {
        void refreshAutomationBacklog()
      }
    }
    refreshIfStale()
    return installWindowVisibilityInterval({
      run: refreshIfStale,
      intervalMs: POLL_MS,
      slowWhileUnfocused: true
    })
  }, [])
  return useSyncExternalStore(subscribe, () => status)
}
