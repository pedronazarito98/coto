import { MessageSquarePlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { DiffLineCounts } from '../right-sidebar/source-control/listing/diff-line-counts'
import { DiffCommentPopover } from '../diff-comments/DiffCommentPopover'
import { nativeChatEditFilePatchText } from '../../../../shared/native-chat/tools/native-chat-edit-cards'
import {
  unifiedLineNumber,
  type NativeChatEditLine
} from '../../../../shared/native-chat/tools/native-chat-edit-model'
import type { DiffTourAnnotation, DiffTourHunk } from '../../../../shared/diff-tour/diff-tour-types'

export type DiffTourCommentRange = { startLine?: number; lineNumber: number }

/** The changed lines a note on this hunk points at; 0 is a whole-file note when positions are unknown. */
export function diffTourHunkCommentRange(hunk: DiffTourHunk): DiffTourCommentRange {
  if (!hunk.lineNumbersKnown) {
    return { lineNumber: 0 }
  }
  const changed = hunk.lines
    .filter((line) => line.kind !== 'context')
    .map((line) => line.newLineNumber ?? line.oldLineNumber)
    .filter((line): line is number => line !== null && line > 0)
  if (changed.length === 0) {
    return { lineNumber: 0 }
  }
  const first = Math.min(...changed)
  const last = Math.max(...changed)
  return first === last ? { lineNumber: last } : { startLine: first, lineNumber: last }
}

/** Rows carry no id; their content and position, counted for repeats, identify them. */
const EXCERPT_LINES = 12

/** The hunk's changed lines, so a note whose position is unknown still says what it is about. */
export function diffTourHunkExcerpt(hunk: DiffTourHunk): string {
  return nativeChatEditFilePatchText(hunk.lines.filter((line) => line.kind !== 'context'))
    .split('\n')
    .slice(0, EXCERPT_LINES)
    .join('\n')
}

function rowKeys(
  lines: readonly NativeChatEditLine[]
): { key: string; line: NativeChatEditLine }[] {
  const seen = new Map<string, number>()
  return lines.map((line) => {
    const signature = `${line.kind}:${line.oldLineNumber}:${line.newLineNumber}:${line.text}`
    const occurrence = seen.get(signature) ?? 0
    seen.set(signature, occurrence + 1)
    return { key: `${signature}:${occurrence}`, line }
  })
}

function HunkRow({ line, gutter }: { line: NativeChatEditLine; gutter: number }) {
  return (
    <div
      className={cn(
        'flex items-start',
        line.kind === 'add' && 'bg-[var(--diff-added-background)]',
        line.kind === 'del' && 'bg-[var(--diff-removed-background)]'
      )}
    >
      {gutter > 0 ? (
        <span
          aria-hidden
          className="shrink-0 select-none pr-1.5 text-right tabular-nums text-muted-foreground"
          style={{ width: `${gutter}ch` }}
        >
          {unifiedLineNumber(line) ?? ''}
        </span>
      ) : null}
      <span aria-hidden className="w-3 shrink-0 select-none text-center text-muted-foreground">
        {line.kind === 'add' ? '+' : line.kind === 'del' ? '-' : ' '}
      </span>
      <span className="min-w-0 whitespace-pre-wrap break-words pr-2">{line.text}</span>
    </div>
  )
}

export function DiffTourHunkView({
  hunk,
  displayPath,
  annotations,
  commenting,
  onStartComment,
  onCancelComment,
  onSubmitComment
}: {
  hunk: DiffTourHunk
  displayPath: string
  annotations: readonly DiffTourAnnotation[]
  commenting: boolean
  onStartComment: () => void
  onCancelComment: () => void
  onSubmitComment: (body: string) => Promise<void>
}): React.JSX.Element {
  const t = useTranslate()
  const gutter = hunk.lineNumbersKnown
    ? Math.max(
        3,
        String(Math.max(0, ...hunk.lines.map((l) => unifiedLineNumber(l) ?? 0))).length + 1
      )
    : 0
  const range = diffTourHunkCommentRange(hunk)
  return (
    <div className="relative rounded-md border border-border">
      <div className="flex min-w-0 items-center gap-2 border-b border-border px-2 py-1">
        <span
          className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground"
          title={hunk.path}
        >
          {hunk.oldPath && hunk.oldPath !== hunk.path
            ? `${hunk.oldPath} → ${displayPath}`
            : displayPath}
        </span>
        <DiffLineCounts added={hunk.added} removed={hunk.removed} size="sm" />
        <Button variant="ghost" size="xs" onClick={onStartComment} aria-pressed={commenting}>
          <MessageSquarePlus className="size-3.5" />
          {t('components.diffTour.comment', 'Comment')}
        </Button>
      </div>
      {hunk.lines.length > 0 ? (
        <div className="max-h-96 overflow-auto bg-editor-surface py-1 font-mono text-xs leading-relaxed text-foreground scrollbar-sleek">
          {rowKeys(hunk.lines).map(({ key, line }) => (
            <HunkRow key={key} line={line} gutter={gutter} />
          ))}
        </div>
      ) : (
        <p className="px-2 py-2 text-xs text-muted-foreground">
          {t('components.diffTour.noRows', 'No line changes to show (rename or binary file).')}
        </p>
      )}
      {annotations.length > 0 ? (
        <ul className="space-y-1 border-t border-border px-2 py-1.5">
          {annotations.map((annotation) => (
            <li key={`${annotation.source}:${annotation.body}`} className="text-xs">
              <span className="font-medium text-foreground">{annotation.source}</span>
              <span className="text-muted-foreground">{` · ${annotation.body}`}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {commenting ? (
        <DiffCommentPopover
          lineNumber={range.lineNumber}
          startLine={range.startLine}
          top={32}
          left={8}
          title={
            range.lineNumber === 0
              ? t('components.diffTour.commentFile', 'Note on {{path}}', { path: displayPath })
              : undefined
          }
          onCancel={onCancelComment}
          onSubmit={onSubmitComment}
        />
      ) : null}
    </div>
  )
}
