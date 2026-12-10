import { Loader2, ShieldCheck, ShieldOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import {
  setSecondOpinionThreadEnabled,
  useSecondOpinionStore,
  type SecondOpinionReview
} from './second-opinion-store'
import { useSecondOpinionEnabled } from './use-second-opinion-trigger'

export type SecondOpinionTarget = { threadId: string; turnKey: string }

export function useSecondOpinionReview(target: SecondOpinionTarget | null) {
  return useSecondOpinionStore((state) =>
    target ? state.threads[target.threadId]?.reviews[target.turnKey] : undefined
  )
}

export function secondOpinionSummaryText(review: SecondOpinionReview, t: Translate): string {
  if (review.status === 'reviewing') {
    return t('components.diffTour.secondOpinion.reviewing', 'Second opinion: reviewing…')
  }
  if (review.status === 'failed') {
    return t('components.diffTour.secondOpinion.unavailable', 'Second opinion unavailable')
  }
  const shown = review.findings.filter((finding) => finding.state !== 'dismissed')
  if (shown.length === 0) {
    return t('components.diffTour.secondOpinion.clean', 'Second opinion: no findings')
  }
  const p1 = shown.filter((finding) => finding.severity === 'P1').length
  const count = t(
    'components.diffTour.secondOpinion.findings',
    'Second opinion: {{count}} findings',
    {
      count: shown.length,
      defaultValue_one: 'Second opinion: {{count}} finding'
    }
  )
  return p1 > 0
    ? `${count} ${t('components.diffTour.secondOpinion.p1Count', '({{p1}} P1)', { p1 })}`
    : count
}

/** The turn's second opinion at a glance, opening the tour, and this chat's on/off switch. */
export function SecondOpinionSummary({
  threadId,
  turnKey,
  onOpen
}: SecondOpinionTarget & { onOpen: () => void }): React.JSX.Element {
  const t = useTranslate()
  const enabled = useSecondOpinionEnabled(threadId)
  const review = useSecondOpinionReview({ threadId, turnKey })
  const toggleLabel = enabled
    ? t('components.diffTour.secondOpinion.turnOffThread', 'Turn off second opinion in this chat')
    : t('components.diffTour.secondOpinion.turnOnThread', 'Turn on second opinion in this chat')
  return (
    <>
      {review ? (
        <Button variant="ghost" size="xs" className="-my-1 min-w-0 shrink" onClick={onOpen}>
          {review.status === 'reviewing' ? <Loader2 aria-hidden className="animate-spin" /> : null}
          <span className="truncate">{secondOpinionSummaryText(review, t)}</span>
        </Button>
      ) : null}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon-xs"
            className="-my-1 shrink-0"
            aria-label={toggleLabel}
            aria-pressed={enabled}
            onClick={() => setSecondOpinionThreadEnabled(threadId, !enabled)}
          >
            {enabled ? <ShieldCheck aria-hidden /> : <ShieldOff aria-hidden />}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top" sideOffset={4}>
          {toggleLabel}
        </TooltipContent>
      </Tooltip>
    </>
  )
}
