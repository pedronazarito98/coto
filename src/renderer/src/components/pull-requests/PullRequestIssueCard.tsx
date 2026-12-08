import { CircleDot, MessageSquare } from 'lucide-react'
import type { GitHubWorkItem } from '../../../../shared/github/work-items/work-item-types'
import { useIntlLocale } from '@/i18n/use-translate'
import { formatUiRelativeTime } from '@/i18n/relative-time-format'
import { cn } from '@/lib/class-names'
import { HOME_CARD_CLASS } from '../home/home-card'
import { pullRequestRepoLabel } from './pull-request-presentation'
import { openWorkItemInCoto } from './pull-request-actions'

/** An issue assigned to you; opens in Coto's own issue page. */
export function PullRequestIssueCard({
  item,
  now
}: {
  item: GitHubWorkItem
  now: number
}): React.JSX.Element {
  const intlLocale = useIntlLocale()
  const updatedAt = Date.parse(item.updatedAt)
  return (
    <button
      type="button"
      onClick={() => openWorkItemInCoto(item)}
      className={cn(
        HOME_CARD_CLASS,
        'flex min-w-0 flex-col gap-2.5 p-4 text-left transition-colors hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
      )}
    >
      <span className="flex items-center gap-2">
        <CircleDot className="size-4 shrink-0 text-status-success" aria-hidden />
        <span className="min-w-0 truncate font-mono text-xs text-muted-foreground">
          {pullRequestRepoLabel(item)}
        </span>
      </span>
      <span className="line-clamp-2 text-sm font-semibold">{item.title}</span>
      {item.labels.length > 0 ? (
        <span className="flex min-w-0 flex-wrap gap-1">
          {item.labels.slice(0, 4).map((label) => (
            <span
              key={label}
              className="inline-flex h-5 max-w-40 items-center truncate rounded-full border border-border px-2 text-2xs text-muted-foreground"
            >
              {label}
            </span>
          ))}
        </span>
      ) : null}
      <span className="mt-auto flex items-center gap-2 border-t border-border pt-2.5 text-xs text-muted-foreground">
        <span className="min-w-0 truncate">{item.author ?? ''}</span>
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          {item.commentCount ? (
            <span className="inline-flex items-center gap-1">
              <MessageSquare className="size-3.5" aria-hidden />
              {item.commentCount}
            </span>
          ) : null}
          {Number.isFinite(updatedAt) ? formatUiRelativeTime(updatedAt - now, intlLocale) : null}
        </span>
      </span>
    </button>
  )
}
