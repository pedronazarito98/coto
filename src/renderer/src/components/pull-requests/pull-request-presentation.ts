import { Check, CircleDashed, X, type LucideIcon } from 'lucide-react'
import type { GitHubWorkItem } from '../../../../shared/github/work-items/work-item-types'
import type { ProviderCheckSummary } from '../../../../shared/github/pull-requests/pull-request-types'
import {
  getCancelledCheckCount,
  getProviderChecksOutcome
} from '../../../../shared/source-control/checks/provider-check-summary'
import type { Translate } from '@/i18n/use-translate'
import { getReviewStateTone, OPEN_REVIEW_STATE_TONE } from '../github/review-state-presentation'

type Presentation = { label: string; className: string }

/** The card's badge: where the review stands, not its checks. */
export function pullRequestReviewBadge(item: GitHubWorkItem, t: Translate): Presentation {
  if (item.state === 'merged') {
    return {
      label: t('auto.components.pullRequests.reviewState.merged', 'Merged'),
      className: getReviewStateTone('merged')
    }
  }
  if (item.state === 'draft') {
    return {
      label: t('auto.components.home.pr.draft', 'Draft'),
      className: getReviewStateTone('draft')
    }
  }
  if (item.reviewDecision === 'APPROVED') {
    return {
      label: t('auto.components.home.pr.approved', 'Approved'),
      className: OPEN_REVIEW_STATE_TONE
    }
  }
  if (item.reviewDecision === 'CHANGES_REQUESTED') {
    return {
      label: t('auto.components.home.pr.changesRequested', 'Changes requested'),
      className:
        'border-status-warning-border bg-status-warning-background text-status-warning-text'
    }
  }
  return {
    label: t('auto.components.pullRequests.reviewState.awaiting', 'Awaiting review'),
    className: getReviewStateTone(null)
  }
}

export type ChecksPresentation = {
  icon: LucideIcon
  label: string
  className: string
}

/** "1 failed", "9/14" while running, "14/14" when green; null without checks. */
export function pullRequestChecks(
  summary: ProviderCheckSummary | undefined,
  t: Translate
): ChecksPresentation | null {
  if (!summary || summary.total === 0 || summary.scope === 'pipeline') {
    return null
  }
  const outcome = getProviderChecksOutcome(summary)
  const ratio = `${summary.passed}/${summary.total}`
  if (outcome === 'failure') {
    return {
      icon: X,
      label: t('auto.components.pullRequests.checks.failed', '{{count}} failed', {
        count: summary.failed - (getCancelledCheckCount(summary) ?? 0)
      }),
      className: 'text-destructive'
    }
  }
  if (outcome === 'pending') {
    return { icon: CircleDashed, label: ratio, className: 'text-status-warning-text' }
  }
  if (outcome === 'success') {
    return { icon: Check, label: ratio, className: 'text-status-success' }
  }
  return { icon: CircleDashed, label: ratio, className: 'text-muted-foreground' }
}

export function pullRequestRepoLabel(item: GitHubWorkItem): string {
  return `${item.prRepo?.repo ?? ''} #${item.number}`.trim()
}
