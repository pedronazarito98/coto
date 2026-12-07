export type SessionOutputKind = 'image' | 'markdown' | 'html' | 'claude-artifact'

export type SessionOutputItem = {
  /** Path for files, URL for claude.ai artifacts; unique within one listing. */
  id: string
  kind: SessionOutputKind
  name: string
  path: string | null
  url: string | null
  sessionId: string
  sessionTitle: string | null
  cwd: string | null
  /** When the session wrote or published it, epoch ms. */
  writtenAt: number
}

export type SessionOutputPreview =
  | { kind: 'image'; dataUrl: string }
  | { kind: 'text'; text: string }
  | { kind: 'too-large'; sizeBytes: number }
  | { kind: 'missing' }

export const SESSION_OUTPUT_IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'] as const

export function sessionOutputKindForPath(path: string): SessionOutputKind | null {
  const extension = path.slice(path.lastIndexOf('.') + 1).toLowerCase()
  if (SESSION_OUTPUT_IMAGE_EXTENSIONS.some((image) => image === extension)) {
    return 'image'
  }
  if (extension === 'md' || extension === 'markdown') {
    return 'markdown'
  }
  if (extension === 'html' || extension === 'htm') {
    return 'html'
  }
  return null
}

export type SessionOutputsApi = {
  list: () => Promise<SessionOutputItem[]>
  preview: (path: string) => Promise<SessionOutputPreview>
}
