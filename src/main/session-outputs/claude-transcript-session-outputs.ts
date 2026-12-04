import { basename } from 'node:path'
import {
  sessionOutputKindForPath,
  type SessionOutputItem
} from '../../shared/session-outputs/session-output-types'

const CLAUDE_ARTIFACT_URL = /https:\/\/claude\.ai\/(?:code\/)?artifact\/[A-Za-z0-9-]+/g

type ToolUse = { name: string; input: Record<string, unknown> }

type TranscriptOutputs = {
  sessionTitle: string | null
  items: SessionOutputItem[]
}

function textOf(content: unknown): string {
  if (typeof content === 'string') {
    return content
  }
  if (Array.isArray(content)) {
    return content
      .map((part) => (isRecord(part) ? textOf(part.text ?? part.content) : ''))
      .join('\n')
  }
  return ''
}

function isArtifactPublish(use: ToolUse): boolean {
  const action = use.input.action
  return (
    use.name === 'Artifact' &&
    (action === undefined || action === 'publish') &&
    use.input.asset !== true
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function timestampOf(entry: Record<string, unknown>, fallback: number): number {
  const parsed = typeof entry.timestamp === 'string' ? Date.parse(entry.timestamp) : Number.NaN
  return Number.isFinite(parsed) ? parsed : fallback
}

/** Lines that can matter; skips JSON.parse on the large request/attachment rows. */
export function mayHoldSessionOutput(line: string): boolean {
  return (
    line.includes('"tool_use"') ||
    line.includes('claude.ai/') ||
    line.includes('"custom-title"') ||
    line.includes('"ai-title"')
  )
}

/** Files a Claude Code session wrote (images, Markdown, HTML) and claude.ai artifacts it published. */
export function collectClaudeTranscriptOutputs(
  lines: Iterable<string>,
  fallbackSessionId: string,
  fallbackTime: number
): TranscriptOutputs {
  const toolUses = new Map<string, ToolUse>()
  const byId = new Map<string, SessionOutputItem>()
  let customTitle: string | null = null
  let aiTitle: string | null = null
  let sessionId = fallbackSessionId
  let cwd: string | null = null

  const record = (item: Omit<SessionOutputItem, 'sessionId' | 'sessionTitle' | 'cwd'>): void => {
    byId.delete(item.id)
    byId.set(item.id, { ...item, sessionId, sessionTitle: null, cwd })
  }

  for (const line of lines) {
    if (!mayHoldSessionOutput(line)) {
      continue
    }
    let entry: unknown
    try {
      entry = JSON.parse(line)
    } catch {
      continue
    }
    if (!isRecord(entry)) {
      continue
    }
    if (entry.type === 'custom-title' && typeof entry.customTitle === 'string') {
      customTitle = entry.customTitle
      continue
    }
    if (entry.type === 'ai-title' && typeof entry.aiTitle === 'string') {
      aiTitle = entry.aiTitle
      continue
    }
    if (typeof entry.sessionId === 'string') {
      sessionId = entry.sessionId
    }
    if (typeof entry.cwd === 'string') {
      cwd = entry.cwd
    }
    const message = isRecord(entry.message) ? entry.message : null
    if (!message || !Array.isArray(message.content)) {
      continue
    }
    const writtenAt = timestampOf(entry, fallbackTime)
    for (const part of message.content) {
      if (!isRecord(part)) {
        continue
      }
      if (
        part.type === 'tool_use' &&
        typeof part.id === 'string' &&
        typeof part.name === 'string'
      ) {
        const input = isRecord(part.input) ? part.input : {}
        toolUses.set(part.id, { name: part.name, input })
        const filePath = typeof input.file_path === 'string' ? input.file_path : null
        const kind = filePath && part.name === 'Write' ? sessionOutputKindForPath(filePath) : null
        if (filePath && kind) {
          record({
            id: filePath,
            kind,
            name: basename(filePath),
            path: filePath,
            url: null,
            writtenAt
          })
        }
        continue
      }
      if (part.type !== 'tool_result') {
        continue
      }
      const use = typeof part.tool_use_id === 'string' ? toolUses.get(part.tool_use_id) : undefined
      if (!use || !isArtifactPublish(use) || part.is_error === true) {
        continue
      }
      const typeUrl = use.input.type_url
      // A publish result names the new page first; later links are the type or files it came from.
      const url = (textOf(part.content).match(CLAUDE_ARTIFACT_URL) ?? []).find(
        (candidate) => candidate !== typeUrl
      )
      const sourcePath = typeof use.input.file_path === 'string' ? use.input.file_path : null
      const title = typeof use.input.title === 'string' ? use.input.title : null
      if (url) {
        record({
          id: url,
          kind: 'claude-artifact',
          name: title ?? (sourcePath ? basename(sourcePath) : url.slice(url.lastIndexOf('/') + 1)),
          path: sourcePath,
          url,
          writtenAt
        })
      }
    }
  }

  const sessionTitle = customTitle ?? aiTitle
  return {
    sessionTitle,
    items: [...byId.values()].map((item) => ({ ...item, sessionTitle }))
  }
}
