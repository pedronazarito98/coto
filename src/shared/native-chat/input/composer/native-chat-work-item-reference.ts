/** A pull request (GitLab: merge request) or issue picked under `#`. */
export type NativeChatWorkItemReference = {
  kind: 'pr' | 'mr' | 'issue'
  number: number
  title: string
  url: string
}

const KIND_LABEL = { pr: 'PR', mr: 'MR', issue: 'Issue' } as const
const KIND_BY_LABEL: Record<string, NativeChatWorkItemReference['kind']> = {
  PR: 'pr',
  MR: 'mr',
  Issue: 'issue'
}

// Label, number, optional title, then an http(s) link with no space or `)` (encoded on the way in).
const REFERENCE_PATTERN = /\[(PR|MR|Issue) #(\d+)(?:: ([^\]\n]*))?\]\((https?:\/\/[^\s()]+)\)/g

function linkTitle(title: string): string {
  return title.replace(/[[\]]/g, '').replace(/\s+/g, ' ').trim()
}

function linkUrl(url: string): string | null {
  const trimmed = url.trim()
  return /^https?:\/\//i.test(trimmed)
    ? // encodeURIComponent leaves parentheses alone.
      trimmed.replace(
        /[\s()]/g,
        (char) => `%${char.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`
      )
    : null
}

/** `[PR #12: Title](url)`: a markdown link the agent reads and can open with its own tools. */
export function workItemReferenceToken(reference: NativeChatWorkItemReference): string | null {
  const url = linkUrl(reference.url)
  if (!url || !Number.isSafeInteger(reference.number) || reference.number < 0) {
    return null
  }
  const title = linkTitle(reference.title)
  return `[${KIND_LABEL[reference.kind]} #${reference.number}${title ? `: ${title}` : ''}](${url})`
}

/** Text split around the work-item tokens in it, each parsed back into its reference; `token` is
 *  the matched text as it was, so a document rebuilt from the parts reads the same. */
export function splitWorkItemReferences(
  text: string
): (string | (NativeChatWorkItemReference & { token: string }))[] {
  const parts: (string | (NativeChatWorkItemReference & { token: string }))[] = []
  let last = 0
  for (const match of text.matchAll(REFERENCE_PATTERN)) {
    const index = match.index ?? 0
    if (index > last) {
      parts.push(text.slice(last, index))
    }
    parts.push({
      kind: KIND_BY_LABEL[match[1]] ?? 'issue',
      number: Number(match[2]),
      title: match[3] ?? '',
      url: match[4],
      token: match[0]
    })
    last = index + match[0].length
  }
  if (last < text.length) {
    parts.push(text.slice(last))
  }
  return parts
}

/** The open `#query` before the caret: `#` at the start or after whitespace, so `C#` stays text.
 *  A bare `#` leading its line waits for the next character: it is usually a heading or comment. */
export function matchWorkItemTrigger(before: string): { start: number; query: string } | null {
  const match = /(?:^|\s)#([^\s#]*)$/.exec(before)
  if (!match) {
    return null
  }
  const start = before.length - match[1].length - 1
  const lineStart = before.lastIndexOf('\n', start - 1) + 1
  if (match[1] === '' && before.slice(lineStart, start).trim() === '') {
    return null
  }
  return { start, query: match[1] }
}

/** Digits match a number by prefix (exact first); words must all be in the title. Order is kept. */
export function filterWorkItemReferences<T extends NativeChatWorkItemReference>(
  items: readonly T[],
  query: string
): T[] {
  const trimmed = query.trim().toLowerCase()
  if (!trimmed) {
    return [...items]
  }
  if (/^\d+$/.test(trimmed)) {
    const hits = items.filter((item) => String(item.number).startsWith(trimmed))
    return [
      ...hits.filter((item) => String(item.number) === trimmed),
      ...hits.filter((item) => String(item.number) !== trimmed)
    ]
  }
  const words = trimmed.split(/\s+/)
  return items.filter((item) => {
    const title = item.title.toLowerCase()
    return words.every((word) => title.includes(word))
  })
}
