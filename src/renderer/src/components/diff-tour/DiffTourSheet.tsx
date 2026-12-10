import { useCallback, useMemo, useRef, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ShortcutKeyCombo } from '@/components/ui/ShortcutKeyCombo'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { getRelativePathInsideRoot } from '@/lib/path'
import { useTranslate } from '@/i18n/use-translate'
import type { NativeChatEditFile } from '../../../../shared/native-chat/tools/native-chat-edit-model'
import type { DiffTourAnnotation, DiffTourHunk } from '../../../../shared/diff-tour/diff-tour-types'
import { DiffTourHunkView, diffTourHunkExcerpt } from './DiffTourHunkView'
import { useDiffTourPlan } from './use-diff-tour-plan'
import { diffTourKindLabel, diffTourStepCopy } from './diff-tour-step-copy'
import { submitDiffTourComment, type DiffTourCommentTarget } from './diff-tour-comment-send'
import { resolveDiffTourCommentRange } from './diff-tour-hunk-locate'
import type { SecondOpinionTarget } from './second-opinion/SecondOpinionSummary'
import {
  SecondOpinionStepCount,
  SecondOpinionTourStatus
} from './second-opinion/SecondOpinionTourStatus'
import { openFindingCount, useSecondOpinionTour } from './second-opinion/use-second-opinion-tour'

function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.tagName === 'TEXTAREA' || target.tagName === 'INPUT')
  )
}

export type DiffTourSheetProps = DiffTourCommentTarget & {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Null while the diff is still loading. */
  files: readonly NativeChatEditFile[] | null
  worktreePath: string | null
  /** The chat turn whose second opinion the tour shows under its hunks. */
  secondOpinion?: SecondOpinionTarget | null
}

export function DiffTourSheet(props: DiffTourSheetProps): React.JSX.Element {
  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      {/* Mounted only while open, so planning starts when the tour does and stops when it closes. */}
      {props.open ? <DiffTourContent {...props} /> : null}
    </Sheet>
  )
}

function DiffTourContent({
  files,
  worktreeId,
  worktreePath,
  commentSource,
  chatSessionId,
  secondOpinion = null,
  onOpenChange
}: DiffTourSheetProps): React.JSX.Element {
  const t = useTranslate()
  const state = useDiffTourPlan(files)
  const [stepIndex, setStepIndex] = useState(0)
  const [reviewed, setReviewed] = useState<ReadonlySet<string>>(new Set())
  const [commentingHunkId, setCommentingHunkId] = useState<string | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)

  const ready = state.status === 'ready' ? state : null
  const steps = useMemo(() => ready?.plan.steps ?? [], [ready])
  const step = steps[Math.min(stepIndex, steps.length - 1)]
  const hunksById = useMemo(
    () => new Map((state.status === 'loading-diff' ? [] : state.hunks).map((h) => [h.id, h])),
    [state]
  )
  const { review, findingAnnotations, sendFinding, dismissFinding } = useSecondOpinionTour(
    secondOpinion,
    { worktreeId, commentSource, chatSessionId },
    worktreePath
  )
  const annotationsByHunk = useMemo(() => {
    const map = new Map<string, DiffTourAnnotation[]>()
    for (const annotation of [...(ready?.plan.annotations ?? []), ...findingAnnotations]) {
      map.set(annotation.hunkId, [...(map.get(annotation.hunkId) ?? []), annotation])
    }
    return map
  }, [findingAnnotations, ready])

  const goTo = useCallback(
    (index: number) => {
      setCommentingHunkId(null)
      setStepIndex(Math.max(0, Math.min(index, steps.length - 1)))
      bodyRef.current?.scrollTo({ top: 0 })
    },
    [steps.length]
  )
  const markReviewedAndAdvance = useCallback(() => {
    if (!step) {
      return
    }
    const next = new Set(reviewed)
    if (next.has(step.id)) {
      next.delete(step.id)
      setReviewed(next)
      return
    }
    next.add(step.id)
    setReviewed(next)
    const after = steps.findIndex(
      (candidate, index) => index > stepIndex && !next.has(candidate.id)
    )
    if (after !== -1) {
      goTo(after)
    }
  }, [goTo, reviewed, step, stepIndex, steps])

  const onKeyDown = (event: React.KeyboardEvent): void => {
    if (!ready || isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
      return
    }
    const key = event.key.toLowerCase()
    if (key === 'arrowright' || key === 'j') {
      goTo(stepIndex + 1)
    } else if (key === 'arrowleft' || key === 'k') {
      goTo(stepIndex - 1)
    } else if (key === 'r') {
      markReviewedAndAdvance()
    } else if (key === 'c' && step?.hunkIds[0]) {
      setCommentingHunkId(step.hunkIds[0])
    } else {
      return
    }
    event.preventDefault()
  }

  const displayPath = (hunk: DiffTourHunk): string =>
    getRelativePathInsideRoot(hunk.path, worktreePath) ?? hunk.path

  const submitComment = async (hunk: DiffTourHunk, body: string): Promise<void> => {
    const outcome = await submitDiffTourComment(
      { worktreeId, commentSource, chatSessionId },
      {
        filePath: displayPath(hunk),
        range: await resolveDiffTourCommentRange(hunk, { worktreeId, worktreePath }),
        body,
        excerpt: diffTourHunkExcerpt(hunk)
      }
    )
    if (outcome) {
      setCommentingHunkId(null)
    }
  }

  const description = ready
    ? [
        t('components.diffTour.stepCount', '{{count}} steps', {
          count: steps.length,
          defaultValue_one: '{{count}} step'
        }),
        t('components.diffTour.reviewedCount', '{{count}} reviewed', {
          count: reviewed.size,
          defaultValue_one: '{{count}} reviewed'
        }),
        ready.plan.origin === 'agent'
          ? t('components.diffTour.orderedBy', 'Order by {{agent}}', {
              agent: ready.plan.agentLabel ?? ''
            })
          : t('components.diffTour.orderedByPath', 'Ordered by file type')
      ].join(' · ')
    : ''

  return (
    <SheetContent side="right" className="w-full sm:max-w-3xl" onKeyDown={onKeyDown}>
      <SheetHeader>
        <SheetTitle>{t('components.diffTour.title', 'Review tour')}</SheetTitle>
        <SheetDescription>{description}</SheetDescription>
      </SheetHeader>
      {ready && ready.plan.origin === 'heuristic' && ready.fallbackReason !== undefined ? (
        <p className="px-4 pt-1 text-xs text-muted-foreground">
          {t(
            'components.diffTour.fallback',
            'The agent’s reading order wasn’t available, so steps are grouped by file type. {{reason}}',
            { reason: ready.fallbackReason }
          )}
        </p>
      ) : null}
      <SecondOpinionTourStatus review={review} />
      {steps.length > 1 ? (
        <nav
          aria-label={t('components.diffTour.steps', 'Steps')}
          className="flex flex-wrap gap-1 px-4 pt-3"
        >
          {steps.map((candidate, index) => (
            <Button
              key={candidate.id}
              variant={index === stepIndex ? 'secondary' : 'ghost'}
              size="xs"
              aria-current={index === stepIndex ? 'step' : undefined}
              className="max-w-56"
              onClick={() => goTo(index)}
            >
              {reviewed.has(candidate.id) ? (
                <Check
                  className="size-3.5"
                  aria-label={t('components.diffTour.reviewed', 'Reviewed')}
                />
              ) : (
                <span className="tabular-nums text-muted-foreground">{index + 1}</span>
              )}
              <span className="truncate">{diffTourStepCopy(candidate, t).title}</span>
              <SecondOpinionStepCount
                count={openFindingCount(candidate.hunkIds, annotationsByHunk)}
              />
            </Button>
          ))}
        </nav>
      ) : null}
      <div
        ref={bodyRef}
        tabIndex={-1}
        className="mt-3 min-h-0 flex-1 overflow-auto border-t border-border px-4 py-3 text-left scrollbar-sleek focus-visible:outline-none"
      >
        {state.status !== 'ready' ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            {state.status === 'loading-diff'
              ? t('components.diffTour.loadingDiff', 'Loading the diff…')
              : t('components.diffTour.planning', 'Planning the reading order…')}
          </div>
        ) : !step ? (
          <p className="text-sm text-muted-foreground">
            {t('components.diffTour.empty', 'No changes to review.')}
          </p>
        ) : (
          <div className="space-y-3">
            <div>
              <div className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t('components.diffTour.stepOf', 'Step {{index}} of {{total}}', {
                  index: stepIndex + 1,
                  total: steps.length
                })}
                {/* A step without agent copy is already titled by its kind. */}
                {step.title ? ` · ${diffTourKindLabel(step.kind, t)}` : null}
              </div>
              <h3 className="mt-1 text-sm font-semibold text-foreground">
                {diffTourStepCopy(step, t).title}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {diffTourStepCopy(step, t).explanation}
              </p>
            </div>
            {step.hunkIds.map((id) => {
              const hunk = hunksById.get(id)
              return hunk ? (
                <DiffTourHunkView
                  key={id}
                  hunk={hunk}
                  displayPath={displayPath(hunk)}
                  annotations={annotationsByHunk.get(id) ?? []}
                  commenting={commentingHunkId === id}
                  onStartComment={() => setCommentingHunkId(id)}
                  onCancelComment={() => setCommentingHunkId(null)}
                  onSubmitComment={(body) => submitComment(hunk, body)}
                  onSendFinding={(annotation) => sendFinding(hunk, displayPath(hunk), annotation)}
                  onDismissFinding={dismissFinding}
                />
              ) : null
            })}
          </div>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-3">
        <Button
          variant="outline"
          size="sm"
          disabled={!ready || stepIndex === 0}
          onClick={() => goTo(stepIndex - 1)}
        >
          <ChevronLeft className="size-4" />
          {t('components.diffTour.previous', 'Previous')}
          <ShortcutKeyCombo keys={['←']} size="compact" />
        </Button>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={!step} onClick={markReviewedAndAdvance}>
            <Check className="size-4" />
            {step && reviewed.has(step.id)
              ? t('components.diffTour.unmarkReviewed', 'Mark unreviewed')
              : t('components.diffTour.markReviewed', 'Mark reviewed')}
            <ShortcutKeyCombo keys={['R']} size="compact" />
          </Button>
          {stepIndex < steps.length - 1 || !ready ? (
            <Button size="sm" disabled={!ready} onClick={() => goTo(stepIndex + 1)}>
              {t('components.diffTour.next', 'Next')}
              <ChevronRight className="size-4" />
              <ShortcutKeyCombo keys={['→']} size="compact" />
            </Button>
          ) : (
            <Button size="sm" onClick={() => onOpenChange(false)}>
              {t('components.diffTour.finish', 'Finish')}
            </Button>
          )}
        </div>
      </div>
    </SheetContent>
  )
}
