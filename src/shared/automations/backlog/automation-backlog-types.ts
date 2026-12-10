import type { TuiAgent } from '../../agent-launch/catalog/tui-agent'

/** A small task queued to spend quota a usage window would otherwise lose. */
export type AutomationBacklogItem = {
  id: string
  repoId: string
  prompt: string
  /** Higher runs first; absent ranks as 0. */
  priority?: number
  createdAt: number
  status: 'queued' | 'running' | 'done' | 'failed'
  automationId?: string
  runId?: string
  startedAt?: number
  finishedAt?: number
  prUrl?: string
  error?: string
}

export type AutomationBacklogSettings = {
  enabled: boolean
  /** Local "HH:MM"; equal start and end turn the night window off. */
  nightStart: string
  nightEnd: string
  maxConcurrent: number
  agentId: TuiAgent
  /** Null keeps the agent's own default model. */
  model: string | null
  /** Unattended runs stall on approval prompts; `own` keeps the agent's configured mode. */
  permissionMode: 'auto' | 'own'
}

export type AutomationBacklogGlobalSettings = {
  /** Absent reads as the off-by-default settings. */
  automationBacklog?: Partial<AutomationBacklogSettings>
}

export const DEFAULT_AUTOMATION_BACKLOG_SETTINGS: AutomationBacklogSettings = {
  enabled: false,
  nightStart: '01:00',
  nightEnd: '06:00',
  maxConcurrent: 1,
  agentId: 'claude',
  model: null,
  permissionMode: 'auto'
}

export const AUTOMATION_BACKLOG_MAX_CONCURRENT = 4

/** Ties the backlog item to the automation its run executes through. */
export const AUTOMATION_BACKLOG_CREATION_KEY_PREFIX = 'backlog:'

const CLOCK_TIME = /^([01]\d|2[0-3]):([0-5]\d)$/

export function parseClockMinutes(value: string): number | null {
  const match = CLOCK_TIME.exec(value)
  return match ? Number(match[1]) * 60 + Number(match[2]) : null
}

export function normalizeAutomationBacklogSettings(
  value: Partial<AutomationBacklogSettings> | undefined
): AutomationBacklogSettings {
  const merged = { ...DEFAULT_AUTOMATION_BACKLOG_SETTINGS, ...value }
  const concurrent = Math.round(Number(merged.maxConcurrent))
  return {
    enabled: merged.enabled === true,
    nightStart:
      parseClockMinutes(merged.nightStart) === null
        ? DEFAULT_AUTOMATION_BACKLOG_SETTINGS.nightStart
        : merged.nightStart,
    nightEnd:
      parseClockMinutes(merged.nightEnd) === null
        ? DEFAULT_AUTOMATION_BACKLOG_SETTINGS.nightEnd
        : merged.nightEnd,
    maxConcurrent: Number.isFinite(concurrent)
      ? Math.min(Math.max(concurrent, 1), AUTOMATION_BACKLOG_MAX_CONCURRENT)
      : 1,
    agentId: merged.agentId,
    model: merged.model?.trim() || null,
    permissionMode: merged.permissionMode === 'own' ? 'own' : 'auto'
  }
}

/** Highest priority first, then oldest. */
export function nextQueuedBacklogItems(
  items: readonly AutomationBacklogItem[],
  count: number
): AutomationBacklogItem[] {
  return items
    .filter((item) => item.status === 'queued')
    .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0) || a.createdAt - b.createdAt)
    .slice(0, Math.max(0, count))
}

/** The first line, shortened, names the item in lists and its automation. */
export function automationBacklogItemTitle(item: Pick<AutomationBacklogItem, 'prompt'>): string {
  const line = item.prompt.trim().split('\n')[0] ?? ''
  return line.length > 80 ? `${line.slice(0, 79)}…` : line
}
