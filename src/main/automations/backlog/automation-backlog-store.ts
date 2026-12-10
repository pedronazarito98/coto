import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import * as z from 'zod'
import { lazyZodSchema } from '../../../shared/schema/lazy-zod-schema'
import { AtomicSnapshotWriter } from '../../persistence/atomic-snapshot-writer'
import type { AutomationBacklogItem } from '../../../shared/automations/backlog/automation-backlog-types'

const FILE_NAME = 'automation-backlog.json'
/** Finished items older than this leave the file; the morning summary only reads the last day. */
const FINISHED_RETENTION_MS = 14 * 24 * 60 * 60_000

export type AutomationBacklogAddInput = {
  repoId: string
  prompt: string
  priority?: number
}

/** The backlog's items, in one JSON file beside the profile. */
export class AutomationBacklogStore {
  private items: AutomationBacklogItem[]
  private readonly writer: AtomicSnapshotWriter
  private readonly listeners = new Set<() => void>()

  private constructor(file: string, items: AutomationBacklogItem[]) {
    this.items = items
    this.writer = new AtomicSnapshotWriter(() => file)
  }

  static async open(userDataPath: string): Promise<AutomationBacklogStore> {
    const file = join(userDataPath, FILE_NAME)
    return new AutomationBacklogStore(file, await readItems(file))
  }

  list(): AutomationBacklogItem[] {
    return this.items.map((item) => ({ ...item }))
  }

  add(input: AutomationBacklogAddInput): AutomationBacklogItem {
    const prompt = input.prompt.trim()
    if (!prompt) {
      throw new Error('A backlog item needs a prompt.')
    }
    const item: AutomationBacklogItem = {
      id: randomUUID(),
      repoId: input.repoId,
      prompt,
      ...(input.priority !== undefined && Number.isFinite(input.priority)
        ? { priority: Math.round(input.priority) }
        : {}),
      createdAt: Date.now(),
      status: 'queued'
    }
    this.commit([...this.items, item])
    return item
  }

  remove(id: string): boolean {
    const next = this.items.filter((item) => item.id !== id)
    if (next.length === this.items.length) {
      return false
    }
    this.commit(next)
    return true
  }

  update(id: string, patch: Partial<AutomationBacklogItem>): AutomationBacklogItem | null {
    let updated: AutomationBacklogItem | null = null
    const next = this.items.map((item) => {
      if (item.id !== id) {
        return item
      }
      updated = { ...item, ...patch, id: item.id }
      return updated
    })
    if (updated) {
      this.commit(next)
    }
    return updated
  }

  onChange(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Publishes the last state before closing, so a quit never drops a launched item's row. */
  async close(): Promise<void> {
    try {
      await this.writer.write(() => this.snapshot())
    } finally {
      this.writer.close()
    }
  }

  private snapshot(): string {
    return JSON.stringify({ version: 1, items: this.items }, null, 2)
  }

  private commit(next: AutomationBacklogItem[]): void {
    const cutoff = Date.now() - FINISHED_RETENTION_MS
    this.items = next.filter((item) => !item.finishedAt || item.finishedAt >= cutoff)
    const snapshot = this.snapshot()
    void this.writer
      .write(() => snapshot)
      .catch((error: unknown) => {
        console.error('[automation-backlog] could not save the backlog', error)
      })
    for (const listener of this.listeners) {
      listener()
    }
  }
}

const BacklogItemSchema = lazyZodSchema(() =>
  z.object({
    id: z.string(),
    repoId: z.string(),
    prompt: z.string(),
    priority: z.number().optional(),
    createdAt: z.number(),
    status: z.enum(['queued', 'running', 'done', 'failed']),
    automationId: z.string().optional(),
    runId: z.string().optional(),
    startedAt: z.number().optional(),
    finishedAt: z.number().optional(),
    prUrl: z.string().optional(),
    error: z.string().optional()
  })
)

/** Unreadable rows are dropped one by one, so one bad row never empties the backlog. */
async function readItems(file: string): Promise<AutomationBacklogItem[]> {
  let parsed: unknown
  try {
    parsed = JSON.parse(await readFile(file, 'utf8'))
  } catch {
    return []
  }
  const items = parsed && typeof parsed === 'object' && 'items' in parsed ? parsed.items : null
  if (!Array.isArray(items)) {
    return []
  }
  return items.flatMap((item: unknown) => {
    const result = BacklogItemSchema.safeParse(item)
    return result.success ? [result.data] : []
  })
}
