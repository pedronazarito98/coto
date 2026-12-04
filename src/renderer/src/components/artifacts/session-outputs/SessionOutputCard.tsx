import type { SessionOutputItem } from '../../../../../shared/session-outputs/session-output-types'
import { formatUiCoarseRelativeTime } from '@/i18n/relative-time-format'
import { SESSION_OUTPUT_KIND_ICON, sessionOutputProject } from './session-output-display'
import { useSessionOutputPreview } from './use-session-output-preview'

function CardThumbnail({ item }: { item: SessionOutputItem }): React.JSX.Element {
  const { preview } = useSessionOutputPreview(item.kind === 'image' ? item.path : null)
  const Icon = SESSION_OUTPUT_KIND_ICON[item.kind]
  if (preview?.kind === 'image') {
    return <img src={preview.dataUrl} alt="" loading="lazy" className="size-full object-cover" />
  }
  return <Icon className="size-8 text-muted-foreground" />
}

export function SessionOutputCard({
  item,
  now,
  onOpen
}: {
  item: SessionOutputItem
  /** Render-stable clock for relative times. */
  now: number
  onOpen: () => void
}): React.JSX.Element {
  const project = sessionOutputProject(item)
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="group flex w-full flex-col overflow-hidden rounded-lg border border-border bg-card text-left transition-colors hover:border-foreground/20 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <span className="flex aspect-[4/3] items-center justify-center overflow-hidden border-b border-border bg-muted">
          <CardThumbnail item={item} />
        </span>
        <span className="flex min-w-0 flex-col gap-0.5 px-3 py-2">
          <span className="truncate text-sm font-medium" title={item.path ?? item.url ?? undefined}>
            {item.name}
          </span>
          <span className="truncate text-xs text-muted-foreground">
            {item.sessionTitle ?? project ?? ''}
          </span>
          <span className="truncate text-2xs text-muted-foreground">
            {[project, formatUiCoarseRelativeTime(item.writtenAt - now)]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </span>
      </button>
    </li>
  )
}
