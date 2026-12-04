import { createReadStream } from 'node:fs'
import { readdir, readFile, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, join } from 'node:path'
import { createInterface } from 'node:readline'
import { claudeProfileHistoryCandidateDirs } from '../claude-accounts/profiles/routing/claude-profile-installed-router'
import {
  sessionOutputKindForPath,
  type SessionOutputItem,
  type SessionOutputPreview
} from '../../shared/session-outputs/session-output-types'
import {
  collectClaudeTranscriptOutputs,
  mayHoldSessionOutput
} from './claude-transcript-session-outputs'

const MAX_TRANSCRIPTS = 400
const MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000
const MAX_IMAGE_BYTES = 15 * 1024 * 1024
const MAX_TEXT_BYTES = 2 * 1024 * 1024

/** Only paths the last scan returned may be read back; the renderer never names arbitrary files. */
let readablePaths = new Set<string>()

type TranscriptFile = { path: string; mtimeMs: number; size: number }

/** Parsed outputs per transcript; reused while the file's mtime and size are unchanged. */
const transcriptCache = new Map<
  string,
  { mtimeMs: number; size: number; items: SessionOutputItem[] }
>()

async function listTranscripts(): Promise<TranscriptFile[]> {
  const roots = [
    ...new Set([
      join(homedir(), '.claude', 'projects'),
      ...claudeProfileHistoryCandidateDirs('projects')
    ])
  ]
  const found: TranscriptFile[] = []
  const cutoff = Date.now() - MAX_AGE_MS
  for (const root of roots) {
    const projects = await readdir(root, { withFileTypes: true }).catch(() => [])
    for (const project of projects) {
      if (!project.isDirectory()) {
        continue
      }
      const dir = join(root, project.name)
      const files = await readdir(dir).catch(() => [])
      for (const file of files) {
        if (!file.endsWith('.jsonl')) {
          continue
        }
        const path = join(dir, file)
        const info = await stat(path).catch(() => null)
        if (info?.isFile() && info.mtimeMs >= cutoff) {
          found.push({ path, mtimeMs: info.mtimeMs, size: info.size })
        }
      }
    }
  }
  return found.sort((a, b) => b.mtimeMs - a.mtimeMs).slice(0, MAX_TRANSCRIPTS)
}

/** Streams the file and keeps only lines that can name an output, so a large transcript never sits in memory whole. */
async function readCandidateLines(path: string): Promise<string[]> {
  const lines: string[] = []
  const reader = createInterface({ input: createReadStream(path, 'utf8'), crlfDelay: Infinity })
  for await (const line of reader) {
    if (mayHoldSessionOutput(line)) {
      lines.push(line)
    }
  }
  return lines
}

async function transcriptOutputs(transcript: TranscriptFile): Promise<SessionOutputItem[]> {
  const cached = transcriptCache.get(transcript.path)
  if (cached && cached.mtimeMs === transcript.mtimeMs && cached.size === transcript.size) {
    return cached.items
  }
  const lines = await readCandidateLines(transcript.path).catch(() => null)
  if (!lines) {
    return []
  }
  const { items } = collectClaudeTranscriptOutputs(
    lines,
    basename(transcript.path, '.jsonl'),
    transcript.mtimeMs
  )
  transcriptCache.set(transcript.path, {
    mtimeMs: transcript.mtimeMs,
    size: transcript.size,
    items
  })
  return items
}

async function fileExists(path: string): Promise<boolean> {
  return (await stat(path).catch(() => null))?.isFile() === true
}

export async function scanSessionOutputs(): Promise<SessionOutputItem[]> {
  const byId = new Map<string, SessionOutputItem>()
  const transcripts = await listTranscripts()
  const listed = new Set(transcripts.map((transcript) => transcript.path))
  for (const path of transcriptCache.keys()) {
    if (!listed.has(path)) {
      transcriptCache.delete(path)
    }
  }
  for (const transcript of transcripts) {
    for (const item of await transcriptOutputs(transcript)) {
      const previous = byId.get(item.id)
      if (!previous || previous.writtenAt < item.writtenAt) {
        byId.set(item.id, item)
      }
    }
  }
  const kept: SessionOutputItem[] = []
  for (const item of byId.values()) {
    // Deleted files are noise; artifacts stay listed since their page lives on claude.ai.
    if (item.kind === 'claude-artifact' || (item.path && (await fileExists(item.path)))) {
      kept.push(item)
    }
  }
  readablePaths = new Set(kept.flatMap((item) => (item.path ? [item.path] : [])))
  return kept.sort((a, b) => b.writtenAt - a.writtenAt)
}

const IMAGE_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml'
}

export async function readSessionOutputPreview(path: string): Promise<SessionOutputPreview> {
  if (!readablePaths.has(path)) {
    throw new Error('Not a listed session output')
  }
  const info = await stat(path).catch(() => null)
  if (!info?.isFile()) {
    return { kind: 'missing' }
  }
  const kind = sessionOutputKindForPath(path)
  if (kind === 'image') {
    if (info.size > MAX_IMAGE_BYTES) {
      return { kind: 'too-large', sizeBytes: info.size }
    }
    const extension = path.slice(path.lastIndexOf('.') + 1).toLowerCase()
    const bytes = await readFile(path)
    return {
      kind: 'image',
      dataUrl: `data:${IMAGE_MIME[extension]};base64,${bytes.toString('base64')}`
    }
  }
  if (info.size > MAX_TEXT_BYTES) {
    return { kind: 'too-large', sizeBytes: info.size }
  }
  return { kind: 'text', text: await readFile(path, 'utf8') }
}
