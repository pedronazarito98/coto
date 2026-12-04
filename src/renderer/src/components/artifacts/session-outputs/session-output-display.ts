import { FileCode2, FileText, Image, Sparkles, type LucideIcon } from 'lucide-react'
import type {
  SessionOutputItem,
  SessionOutputKind
} from '../../../../../shared/session-outputs/session-output-types'

export const SESSION_OUTPUT_KIND_ICON: Record<SessionOutputKind, LucideIcon> = {
  image: Image,
  markdown: FileText,
  html: FileCode2,
  'claude-artifact': Sparkles
}

/** The folder the session ran in, shortened to its last segment. */
export function sessionOutputProject(item: SessionOutputItem): string | null {
  if (!item.cwd) {
    return null
  }
  const parts = item.cwd.split(/[\\/]/).filter(Boolean)
  return parts.at(-1) ?? null
}

/** Agent-written docs often open with YAML frontmatter; the preview shows only the body. */
export function stripMarkdownFrontmatter(text: string): string {
  return text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '')
}

export function matchesSessionOutputQuery(item: SessionOutputItem, query: string): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) {
    return true
  }
  return [item.name, item.sessionTitle, item.cwd, item.path, item.url].some((field) =>
    field?.toLowerCase().includes(needle)
  )
}
