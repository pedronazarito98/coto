import { Loader2 } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import type { SecondOpinionReview } from './second-opinion-store'

/** A line under the tour's header while the second opinion runs, or saying why it couldn't. */
export function SecondOpinionTourStatus({
  review
}: {
  review: SecondOpinionReview | undefined
}): React.JSX.Element | null {
  const t = useTranslate()
  if (review?.status === 'reviewing') {
    return (
      <p className="flex items-center gap-1.5 px-4 pt-1 text-xs text-muted-foreground">
        <Loader2 className="size-3 animate-spin" />
        {t(
          'components.diffTour.secondOpinion.reviewingLong',
          'A second agent is reviewing this change…'
        )}
      </p>
    )
  }
  if (review?.status === 'failed') {
    return (
      <p className="px-4 pt-1 text-xs text-muted-foreground">
        {t(
          'components.diffTour.secondOpinion.failed',
          'The second opinion couldn’t run. {{reason}}',
          {
            reason: review.error ?? ''
          }
        )}
      </p>
    )
  }
  return null
}

/** How many unsent findings a tour step holds, beside its title. */
export function SecondOpinionStepCount({ count }: { count: number }): React.JSX.Element | null {
  const t = useTranslate()
  if (count === 0) {
    return null
  }
  return (
    <span
      className="tabular-nums text-status-warning-text"
      aria-label={t('components.diffTour.secondOpinion.stepFindings', '{{count}} findings', {
        count,
        defaultValue_one: '{{count}} finding'
      })}
    >
      {count}
    </span>
  )
}
