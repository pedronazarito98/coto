import type { Translate } from '@/i18n/use-translate'
import type { DiffTourStep, DiffTourStepKind } from '../../../../shared/diff-tour/diff-tour-types'

export function diffTourKindLabel(kind: DiffTourStepKind, t: Translate): string {
  switch (kind) {
    case 'core':
      return t('components.diffTour.kind.core', 'Start here: core of the change')
    case 'callers':
      return t('components.diffTour.kind.callers', 'Then: call sites')
    case 'tests':
      return t('components.diffTour.kind.tests', 'Tests')
    case 'noise':
      return t('components.diffTour.kind.noise', 'Noise')
    case 'other':
      return t('components.diffTour.kind.other', 'Other changes')
  }
}

function kindExplanation(kind: DiffTourStepKind, t: Translate): string {
  switch (kind) {
    case 'core':
      return t('components.diffTour.explain.core', 'The main logic this change adds or alters.')
    case 'callers':
      return t('components.diffTour.explain.callers', 'Code that uses or wires up the core change.')
    case 'tests':
      return t('components.diffTour.explain.tests', 'Tests and fixtures that cover the change.')
    case 'noise':
      return t(
        'components.diffTour.explain.noise',
        'Formatting, lockfiles and generated files. Skim them.'
      )
    case 'other':
      return t('components.diffTour.explain.other', 'Docs, config and other files.')
  }
}

/** The agent's copy when it wrote some, else the step kind's own. */
export function diffTourStepCopy(
  step: DiffTourStep,
  t: Translate
): { title: string; explanation: string } {
  return {
    title: step.title || diffTourKindLabel(step.kind, t),
    explanation: step.explanation || kindExplanation(step.kind, t)
  }
}
