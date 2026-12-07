import React from 'react'
import { BookMarked } from 'lucide-react'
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

/** Project and start branch above the prompt card. */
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
}: NewWorkspaceComposerHeaderProps): React.JSX.Element | null {
  const showBaseRefPicker =
    Boolean(onBaseBranchChange) &&
    shouldShowComposerBaseRefPicker({
      selectedRepoIsGit,
      branchesEnabled,
      smartNameMode: smartNameMode ?? 'smart',
      smartNameSelectionKind: smartNameSelection?.kind ?? null
    })
  if (!projectName) {
    return null
  }
  return (
    <div className="flex max-w-full min-w-0 items-center gap-2 px-1 text-xs text-muted-foreground">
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
  )
}
