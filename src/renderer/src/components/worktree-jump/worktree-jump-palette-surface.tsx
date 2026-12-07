import { ShortcutKeyCombo } from '../ui/ShortcutKeyCombo'
import { useShortcutKeyDetails } from '@/lib/keyboard/useShortcutLabel'
import { WorktreeJumpPaletteTaskSearchStatus } from './tasks/worktree-jump-palette-task-search-status'
import type React from 'react'
import { X } from 'lucide-react'
import { CommandDialog, CommandEmpty, CommandInput, CommandList } from '@/components/ui/command'
import { TooltipProvider } from '@/components/ui/tooltip'
import PaletteFilterMenu from '@/components/cmd-j/PaletteFilterMenu'
import PaletteFilterChips from '@/components/cmd-j/PaletteFilterChips'
import { PaletteLiveStatusProvider } from '@/components/cmd-j/palette-live-status'
import PaletteKindChips from '@/components/cmd-j/PaletteKindChips'
import { cyclePaletteKind } from '@/components/cmd-j/palette-kind-filter'
import { useTranslate } from '@/i18n/use-translate'
import { isCommandInputCaretKey } from '@/lib/keyboard/command-input-caret-keys'
import { WorkspaceEmojiSuggestionPopover } from '@/components/workspace-emoji/WorkspaceEmojiSuggestionPopover'
import type { WorktreeJumpPaletteController } from './use-worktree-jump-palette-controller'
import { WorktreeJumpPaletteEntry } from './rows/worktree-jump-palette-entry'
import { PaletteState } from './rows/worktree-jump-palette-row-content'
import { getWorktreeJumpPaletteEmptyState } from './results/worktree-jump-palette-empty-state'
import {
  WorktreeJumpPaletteFooter,
  WorktreeJumpPaletteLiveStatus
} from './worktree-jump-palette-footer'

const RESULT_KEYS = new Set(['Enter', 'ArrowDown', 'ArrowUp', 'Home', 'End', 'PageDown', 'PageUp'])

export function WorktreeJumpPaletteSurface({
  controller,
  resultsReady,
  revealResultsNow
}: {
  controller: WorktreeJumpPaletteController
  resultsReady: boolean
  revealResultsNow: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const selectedTask = controller.taskItems.find(
    (item) => item.id === controller.commandSelectedItemId
  )
  const paletteShortcut = useShortcutKeyDetails('worktree.palette')
  const emptyState = getWorktreeJumpPaletteEmptyState(controller, t)
  const { scoped, botsEnabled } = controller.botScope
  const scopeHintId = 'worktree-jump-palette-bot-scope-hint'
  const placeholder = scoped
    ? t('bots.palette.scopedPlaceholder', 'Search bots...')
    : botsEnabled
      ? t(
          'bots.palette.placeholder',
          'Search bots, chats, terminals, workspaces, tasks, settings, and actions...'
        )
      : t(
          'auto.components.WorktreeJumpPalette.27f10cca63',
          'Search chats, terminals, workspaces, tasks, settings, and actions...'
        )
  const paletteDialog = (
    <CommandDialog
      open={controller.visible}
      onOpenChange={controller.handleOpenChange}
      shouldFilter={false}
      onOpenAutoFocus={controller.handleOpenAutoFocus}
      onCloseAutoFocus={controller.handleCloseAutoFocus}
      title={t('auto.components.WorktreeJumpPalette.4ee378034d', 'Jump to...')}
      description={
        botsEnabled
          ? t(
              'bots.palette.description',
              'Search bots, chats, terminals, workspaces, tasks, settings, and actions'
            )
          : t(
              'auto.components.WorktreeJumpPalette.2770f02910',
              'Search chats, terminals, workspaces, tasks, settings, and actions'
            )
      }
      surface="palette"
      contentClassName="top-[min(12%,6.5rem)] w-[640px] max-w-[96vw] max-h-[min(90vh,calc(100vh-1.5rem))] overflow-hidden"
      commandProps={{
        loop: true,
        value: controller.commandSelectedItemId,
        onValueChange: controller.handleCommandSelectionChange,
        className:
          'jump-palette-command bg-transparent [&_[cmdk-item]]:px-2.5 [&_[cmdk-item]]:py-2',
        onKeyDownCapture: (event: React.KeyboardEvent) => {
          // Ctrl/Cmd chords include cmdk's Ctrl+N/J/P/K list navigation.
          if (!resultsReady && (RESULT_KEYS.has(event.key) || event.ctrlKey || event.metaKey)) {
            revealResultsNow()
          }
          if (
            selectedTask &&
            event.key === 'Enter' &&
            (navigator.userAgent.includes('Mac') ? event.metaKey : event.ctrlKey)
          ) {
            event.preventDefault()
            event.stopPropagation()
            controller.handleSelectTask(selectedTask.result, true)
            return
          }
          if (
            controller.selectionMovedByUserRef &&
            ['ArrowDown', 'ArrowUp', 'Home', 'End', 'PageDown', 'PageUp'].includes(event.key) &&
            !(event.target instanceof HTMLInputElement && isCommandInputCaretKey(event))
          ) {
            controller.selectionMovedByUserRef.current = true
          }
        }
      }}
    >
      <CommandInput
        ref={controller.inputRef}
        placeholder={placeholder}
        truncatePlaceholder
        aria-label={scoped ? t('bots.palette.scopedLabel', 'Search bots') : placeholder}
        aria-describedby={botsEnabled && !scoped ? scopeHintId : undefined}
        value={controller.query}
        onValueChange={controller.emojiInput.handleValueChange}
        onClick={(event) => controller.emojiInput.syncCursor(event.currentTarget)}
        onSelect={(event) => controller.emojiInput.syncCursor(event.currentTarget)}
        onKeyDown={(event) => {
          controller.emojiInput.handleKeyDown(event)
          // Tab cycles the kind chips; the emoji picker claims it first while open.
          if (event.key !== 'Tab' || event.defaultPrevented || scoped) {
            return
          }
          if (event.altKey || event.ctrlKey || event.metaKey) {
            return
          }
          event.preventDefault()
          controller.setKind(cyclePaletteKind(controller.kind, event.shiftKey ? -1 : 1))
          controller.setSelectedItemId('')
        }}
        variant="palette"
        className="h-[52px] min-w-0 flex-1"
        leading={
          scoped ? (
            <button
              type="button"
              // Backspace is the keyboard path; Tab doesn't stop here.
              tabIndex={-1}
              aria-label={t('bots.palette.chipLabel', 'Bots, show everything')}
              className="mr-2 inline-flex shrink-0 items-center gap-1 rounded-md bg-accent px-1.5 py-0.5 text-[12px] font-medium text-foreground hover:bg-accent/80"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => controller.botScope.leaveBotScope('')}
            >
              {t('bots.palette.chip', 'Bots')}
              <X className="size-3 text-muted-foreground" aria-hidden="true" />
            </button>
          ) : null
        }
        trailing={
          <div
            ref={controller.setDialogElementFromNode}
            className="flex shrink-0 items-center gap-2"
          >
            <PaletteFilterMenu
              model={controller.filterModel}
              filter={controller.filter}
              onFilterChange={controller.setFilter}
              onRequestInputFocus={controller.focusPaletteInput}
              portalContainer={controller.dialogElement}
              pausedReason={
                scoped
                  ? t('bots.palette.filtersPaused', 'Filters apply to workspaces, not bots')
                  : null
              }
            />
            {paletteShortcut.keys.length > 0 ? (
              <ShortcutKeyCombo keys={paletteShortcut.keys} size="compact" />
            ) : null}
          </div>
        }
      />
      <WorkspaceEmojiSuggestionPopover
        anchorRef={controller.inputRef}
        open={controller.emojiInput.open}
        commandValue={controller.emojiInput.commandValue}
        heading={t('auto.components.new.workspace.SmartWorkspaceNameField.emoji', 'Emoji')}
        suggestions={controller.emojiInput.suggestions}
        onCommandValueChange={controller.emojiInput.onCommandValueChange}
        onSelect={controller.emojiInput.selectSuggestion}
        onOpenChange={(open) => !open && controller.emojiInput.close()}
        portalContainer={controller.dialogElement}
        side="bottom"
        contentClassName="w-80"
      />
      {botsEnabled && !scoped ? (
        <span id={scopeHintId} className="sr-only">
          {t('bots.palette.scopeHint', 'Type @ to show only bots')}
        </span>
      ) : null}
      {/* Paused while showing only bots, so nothing here can edit a filter that isn't applied. */}
      {scoped ? null : (
        <PaletteKindChips
          kind={controller.kind}
          onKindChange={(next) => {
            controller.setKind(next)
            controller.setSelectedItemId('')
            controller.focusPaletteInput()
          }}
        />
      )}
      {scoped ? null : (
        <PaletteFilterChips
          model={controller.filterModel}
          filter={controller.filter}
          onFilterChange={controller.setFilter}
        />
      )}
      <CommandList
        ref={controller.listRef}
        onPointerDownCapture={() => {
          controller.selectionMovedByUserRef.current = true
        }}
        className="max-h-[min(600px,calc(100vh-14rem))] px-2.5 pb-2.5 pt-2"
      >
        {/* The opening frame paints only the input; results fill in on the next frame. */}
        {!resultsReady ? null : controller.isLoading &&
          controller.selectableItems.length === 0 &&
          !controller.showCreateAction ? (
          <PaletteState
            title={t('auto.components.WorktreeJumpPalette.ff908adfe9', 'Loading jump targets')}
            subtitle={t(
              'auto.components.WorktreeJumpPalette.684e8d7bc2',
              'Gathering your recent worktrees and open tabs.'
            )}
          />
        ) : controller.selectableItems.length === 0 && !controller.showCreateAction ? (
          <CommandEmpty className="py-0">
            <PaletteState title={emptyState.title} subtitle={emptyState.subtitle} />
          </CommandEmpty>
        ) : (
          <>
            {controller.botScopeNote ? (
              <div className="mx-0.5 mt-2 px-3 py-1.5 text-[12px] text-muted-foreground">
                {controller.botScopeNote}
              </div>
            ) : null}
            {controller.listEntries.map((entry, index) => (
              <WorktreeJumpPaletteEntry
                key={controller.listEntryRenderKeys[index] ?? entry.id}
                entry={entry}
                renderKey={controller.listEntryRenderKeys[index] ?? entry.id}
                controller={controller}
              />
            ))}
          </>
        )}
        <WorktreeJumpPaletteTaskSearchStatus
          loading={controller.taskSearchLoading}
          failures={controller.taskSearchFailures}
          onRetry={controller.retryTaskSearch}
        />
      </CommandList>
      <WorktreeJumpPaletteFooter controller={controller} taskSelected={Boolean(selectedTask)} />
      <WorktreeJumpPaletteLiveStatus controller={controller} />
    </CommandDialog>
  )

  return (
    <TooltipProvider>
      <PaletteLiveStatusProvider active={controller.paletteStatusInputsActive}>
        {paletteDialog}
      </PaletteLiveStatusProvider>
    </TooltipProvider>
  )
}
