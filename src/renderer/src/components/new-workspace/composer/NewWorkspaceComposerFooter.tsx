import React from 'react'
import { ArrowUp, LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SwitchIndicator } from '@/components/ui/switch'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { ButtonKeyHint } from '@/components/ui/ButtonKeyHint'
import type { NewWorkspaceComposerCardProps } from './new-workspace-composer-card-props'

type NewWorkspaceComposerSubmitProps = Pick<
  NewWorkspaceComposerCardProps,
  | 'showCreateMultiple'
  | 'createMultiple'
  | 'onCreateMultipleChange'
  | 'onCreate'
  | 'createDisabled'
  | 'creating'
  | 'primaryActionLabel'
> & {
  submitShortcutModifierLabel: string
}

/** The prompt card's trailing controls: Create more, then the round submit. */
export function NewWorkspaceComposerSubmit({
  showCreateMultiple = false,
  createMultiple = false,
  onCreateMultipleChange,
  onCreate,
  createDisabled,
  creating,
  primaryActionLabel,
  submitShortcutModifierLabel
}: NewWorkspaceComposerSubmitProps): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="ml-auto flex shrink-0 items-center gap-3">
      {showCreateMultiple ? (
        <button
          type="button"
          role="switch"
          aria-checked={createMultiple}
          onClick={() => onCreateMultipleChange?.(!createMultiple)}
          className="group flex w-fit cursor-pointer items-center gap-2 rounded-md text-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <SwitchIndicator checked={createMultiple} />
          <span className="text-muted-foreground transition-colors group-hover:text-foreground">
            {t('auto.components.NewWorkspaceComposerCard.createMultiple', 'Create more')}
          </span>
        </button>
      ) : null}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            onClick={() => void onCreate()}
            disabled={createDisabled}
            size="icon-round"
            // Why: the glyph has no text; the button keeps the full action name for AT.
            aria-label={primaryActionLabel}
          >
            {creating ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <ArrowUp className="size-4" />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top" sideOffset={6}>
          <span className="flex items-center gap-1">
            {primaryActionLabel}
            <ButtonKeyHint modifierLabel={submitShortcutModifierLabel} />
          </span>
        </TooltipContent>
      </Tooltip>
    </div>
  )
}

export function NewWorkspaceComposerCreateError({
  createError
}: Pick<NewWorkspaceComposerCardProps, 'createError'>): React.JSX.Element | null {
  if (!createError) {
    return null
  }
  return (
    <div
      role="alert"
      className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
    >
      {createError.help ? (
        <div className="space-y-1">
          <p className="font-medium">{createError.title}</p>
          <p>{createError.message}</p>
          <p className="text-destructive/85">{createError.help}</p>
        </div>
      ) : (
        createError.message
      )}
    </div>
  )
}
