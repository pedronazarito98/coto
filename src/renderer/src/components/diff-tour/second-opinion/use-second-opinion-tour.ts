import { useMemo } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import type {
  DiffTourAnnotation,
  DiffTourHunk
} from '../../../../../shared/diff-tour/diff-tour-types'
import { diffTourHunkExcerpt } from '../DiffTourHunkView'
import { submitDiffTourComment, type DiffTourCommentTarget } from '../diff-tour-comment-send'
import { resolveDiffTourCommentRange } from '../diff-tour-hunk-locate'
import { setSecondOpinionFindingState, type SecondOpinionReview } from './second-opinion-store'
import { useSecondOpinionReview, type SecondOpinionTarget } from './SecondOpinionSummary'

/** Findings the reader hasn't sent yet in these hunks, for a step's count. */
export function openFindingCount(
  hunkIds: readonly string[],
  annotationsByHunk: ReadonlyMap<string, readonly DiffTourAnnotation[]>
): number {
  return hunkIds.reduce(
    (sum, id) =>
      sum +
      (annotationsByHunk.get(id) ?? []).filter((note) => note.finding && !note.finding.sent).length,
    0
  )
}

/** A turn's second opinion as tour annotations, with its send and dismiss actions. */
export function useSecondOpinionTour(
  target: SecondOpinionTarget | null,
  comment: DiffTourCommentTarget,
  worktreePath: string | null
): {
  review: SecondOpinionReview | undefined
  findingAnnotations: DiffTourAnnotation[]
  sendFinding: (hunk: DiffTourHunk, filePath: string, note: DiffTourAnnotation) => Promise<void>
  dismissFinding: (note: DiffTourAnnotation) => void
} {
  const t = useTranslate()
  const review = useSecondOpinionReview(target)
  const findingAnnotations = useMemo((): DiffTourAnnotation[] => {
    if (review?.status !== 'done') {
      return []
    }
    const source = review.reviewerLabel
      ? t('components.diffTour.secondOpinion.sourceWithAgent', 'Second opinion · {{agent}}', {
          agent: review.reviewerLabel
        })
      : t('components.diffTour.secondOpinion.source', 'Second opinion')
    return review.findings.flatMap((finding) =>
      finding.state === 'dismissed'
        ? []
        : [
            {
              hunkId: finding.hunkId,
              source,
              body: finding.body,
              tone: 'warning' as const,
              finding: {
                id: finding.id,
                severity: finding.severity,
                line: finding.line,
                sent: finding.state === 'sent',
                outdated: finding.outdated
              }
            }
          ]
    )
  }, [review, t])

  const sendFinding = async (
    hunk: DiffTourHunk,
    filePath: string,
    note: DiffTourAnnotation
  ): Promise<void> => {
    const finding = note.finding
    if (!finding || !target) {
      return
    }
    // The same path a tour comment takes: saved with the diff notes, then sent to the chat's agent.
    const outcome = await submitDiffTourComment(comment, {
      filePath,
      range:
        finding.line !== null
          ? { lineNumber: finding.line }
          : await resolveDiffTourCommentRange(hunk, {
              worktreeId: comment.worktreeId,
              worktreePath
            }),
      body: t(
        'components.diffTour.secondOpinion.notePrefix',
        'Second opinion ({{severity}}): {{body}}',
        { severity: finding.severity, body: note.body }
      ),
      excerpt: diffTourHunkExcerpt(hunk)
    })
    // A note saved but not delivered stays open, so the finding can still be sent.
    if (outcome === 'sent') {
      setSecondOpinionFindingState(target.threadId, target.turnKey, finding.id, 'sent')
    }
  }
  const dismissFinding = (note: DiffTourAnnotation): void => {
    if (note.finding && target) {
      setSecondOpinionFindingState(target.threadId, target.turnKey, note.finding.id, 'dismissed')
    }
  }
  return { review, findingAnnotations, sendFinding, dismissFinding }
}
