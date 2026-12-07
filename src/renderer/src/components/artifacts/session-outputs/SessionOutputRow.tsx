import type { SessionOutputItem } from '../../../../../shared/session-outputs/session-output-types'
import { formatUiCoarseRelativeTime } from '@/i18n/relative-time-format'
import { RAIL_PAGE_GUTTER_X } from '@/components/rail-page/RailPage'
import { cn } from '@/lib/class-names'
import { SESSION_OUTPUT_KIND_ICON, sessionOutputProject } from './session-output-display'

/** One line per output, for lists where a thumbnail adds nothing (claude.ai links). */
export function SessionOutputRow({
  item,
  now,
  onOpen
}: {
  item: SessionOutputItem
  /** Render-stable clock for relative times. */
  now: number
  onOpen: () => void
}): React.JSX.Element {
  const Icon = SESSION_OUTPUT_KIND_ICON[item.kind]
  const project = sessionOutputProject(item)
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          'flex w-full items-center gap-3 py-2 text-left hover:bg-accent focus-visible:bg-accent focus-visible:outline-none',
          RAIL_PAGE_GUTTER_X
        )}
      >
        <Icon className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm">{item.name}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {[item.sessionTitle, project].filter(Boolean).join(' · ')}
          </span>
        </span>
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
          {formatUiCoarseRelativeTime(item.writtenAt - now)}
        </span>
      </button>
    </li>
  )
}
