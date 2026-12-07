import React from 'react'
import { BookMarked } from 'lucide-react'
import { DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useTranslate } from '@/i18n/use-translate'
import { shouldShowComposerBaseRefPicker } from '../branch-selection/base-ref-picker-visibility'
import { ComposerBaseRefPicker } from '../branch-selection/ComposerBaseRefPicker'
import type { NewWorkspaceComposerCardProps } from './new-workspace-composer-card-props'

type NewWorkspaceComposerHeaderProps = Pick<
  NewWorkspaceComposerCardProps,
  | 'repoId'
  | 'selectedRepoIsGit'
  | 'branchesEnabled'
  | 'smartNameMode'
  | 'smartNameSelection'
  | 'baseBranch'
  | 'onBaseBranchChange'
  | 'startFromResetHint'
  | 'selectedRepoRequiresConnection'
> & {
  projectName: string | null
}

/** Project and start branch above the question, as the new-session screen opens. */
export function NewWorkspaceComposerHeader({
  projectName,
  repoId,
  selectedRepoIsGit,
  branchesEnabled = true,
  smartNameMode,
  smartNameSelection,
  baseBranch,
  onBaseBranchChange,
  startFromResetHint,
  selectedRepoRequiresConnection
}: NewWorkspaceComposerHeaderProps): React.JSX.Element {
  const t = useTranslate()
  const showBaseRefPicker =
    Boolean(onBaseBranchChange) &&
    shouldShowComposerBaseRefPicker({
      selectedRepoIsGit,
      branchesEnabled,
      smartNameMode: smartNameMode ?? 'smart',
      smartNameSelectionKind: smartNameSelection?.kind ?? null
    })
  return (
    <div className="flex flex-col items-center gap-2 pb-1 text-center">
      {projectName ? (
        <div className="flex max-w-full min-w-0 items-center gap-2 text-xs text-muted-foreground">
          <BookMarked className="size-3.5 shrink-0" aria-hidden />
          <span className="min-w-0 truncate">{projectName}</span>
          {showBaseRefPicker && onBaseBranchChange ? (
            <>
              <span aria-hidden className="text-muted-foreground/60">
                ·
              </span>
              <ComposerBaseRefPicker
                repoId={repoId}
                baseBranch={baseBranch}
                onBaseBranchChange={onBaseBranchChange}
                resetHint={startFromResetHint}
                readOnly={selectedRepoRequiresConnection}
              />
            </>
          ) : null}
        </div>
      ) : null}
      <DialogTitle size="display">
        {projectName
          ? t('auto.components.newSession.titleInProject', 'What are we building in {{project}}?', {
              project: projectName
            })
          : t('auto.components.newSession.title', 'What are we building?')}
      </DialogTitle>
      <DialogDescription className="sr-only">
        {t(
          'components.newWorkspace.createDescription',
          'Choose the project and workspace name. Select an agent if you want to start one.'
        )}
      </DialogDescription>
    </div>
  )
}
