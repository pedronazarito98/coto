import type { KeyboardEvent } from 'react'
import { Paperclip, Trash2 } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { formatUiCoarseRelativeTime } from '@/i18n/relative-time-format'
import type { NativeChatPromptStashEntry } from '../../drafts/stash/native-chat-prompt-stash-storage'

const PREVIEW_CHARS = 80

/** One line of the prompt as the user reads it: link labels instead of chip markup. */
export function nativeChatPromptStashPreview(text: string): string {
  const plain = text
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
  return plain.length > PREVIEW_CHARS ? `${plain.slice(0, PREVIEW_CHARS - 1)}…` : plain
}

export function NativeChatPromptStashMenu({
  open,
  entries,
  now,
  onOpenChange,
  onRestore,
  onDelete,
  onCloseAutoFocus
}: {
  open: boolean
  entries: readonly NativeChatPromptStashEntry[]
  now: number
  onOpenChange: (open: boolean) => void
  onRestore: (id: string) => void
  onDelete: (id: string) => void
  onCloseAutoFocus?: (event: Event) => void
}): React.JSX.Element {
  const t = useTranslate()
  const deleteLabel = t('components.native-chat.promptStash.delete', 'Delete stashed prompt')
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange} modal={false}>
      {/* Why a zero-size trigger: the menu opens from the keyboard and anchors to the composer's top edge. */}
      <DropdownMenuTrigger asChild>
        <span aria-hidden className="pointer-events-none ml-3 block h-0 w-0" tabIndex={-1} />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        align="start"
        className="w-[min(26rem,calc(100vw-2rem))]"
        onCloseAutoFocus={onCloseAutoFocus}
        // Why: opened from the keyboard, so Enter restores the newest entry straight away.
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          const content = event.currentTarget
          if (content instanceof HTMLElement) {
            content.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
          }
        }}
      >
        <DropdownMenuLabel>
          {t('components.native-chat.promptStash.title', 'Stashed prompts')}
        </DropdownMenuLabel>
        {entries.map((entry) => {
          const preview = nativeChatPromptStashPreview(entry.draft.text)
          const attachments = entry.draft.images.length
          return (
            <DropdownMenuItem
              key={entry.id}
              className="group/stash"
              onSelect={() => onRestore(entry.id)}
              onKeyDown={(event: KeyboardEvent) => {
                if (event.key === 'Delete' || event.key === 'Backspace') {
                  event.preventDefault()
                  onDelete(entry.id)
                }
              }}
            >
              <span className="flex min-w-0 flex-1 items-center gap-2">
                <span className="min-w-0 flex-1 truncate">
                  {preview ||
                    t('components.native-chat.promptStash.attachmentsOnly', 'Attachments only')}
                </span>
                {attachments > 0 ? (
                  <span className="flex shrink-0 items-center gap-0.5 text-xs text-muted-foreground tabular-nums">
                    <Paperclip className="size-3" aria-hidden />
                    {attachments}
                  </span>
                ) : null}
                <span className="shrink-0 text-xs text-muted-foreground">
                  {formatUiCoarseRelativeTime(entry.stashedAt - now)}
                </span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label={deleteLabel}
                      tabIndex={-1}
                      className="-my-1 -mr-1 flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground opacity-0 group-hover/stash:opacity-100 group-focus/stash:opacity-100 hover:text-foreground focus-visible:opacity-100"
                      // Why only click: the row's pointerdown must still run, or pointerup would select it.
                      onClick={(event) => {
                        event.preventDefault()
                        event.stopPropagation()
                        onDelete(entry.id)
                      }}
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right" sideOffset={4}>
                    {deleteLabel}
                  </TooltipContent>
                </Tooltip>
              </span>
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
