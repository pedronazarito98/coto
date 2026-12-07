import type React from 'react'
import { ShortcutKeyCombo } from '@/components/ui/ShortcutKeyCombo'
import { useTranslate } from '@/i18n/use-translate'
import { getPaletteFilterSelectionCount } from '@/components/cmd-j/palette-filter'
import type { WorktreeJumpPaletteController } from './use-worktree-jump-palette-controller'
import { getWorktreeJumpPaletteResultCount } from './results/worktree-jump-palette-empty-state'

function FooterHint({
  keys,
  label
}: {
  keys: readonly (readonly string[])[]
  label: string
}): React.JSX.Element {
  return (
    <span className="inline-flex items-center gap-1">
      {keys.map((combo) => (
        <ShortcutKeyCombo key={combo.join('+')} keys={[...combo]} size="compact" />
      ))}
      <span>{label}</span>
    </span>
  )
}

export function WorktreeJumpPaletteFooter({
  controller,
  taskSelected
}: {
  controller: WorktreeJumpPaletteController
  taskSelected: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const modKey = navigator.userAgent.includes('Mac') ? '⌘' : 'Ctrl'
  const { scoped, botsEnabled } = controller.botScope
  return (
    // Wraps on narrow windows and long translations instead of clipping its first keys.
    <div className="flex min-h-9 flex-wrap items-center gap-x-3.5 gap-y-1 border-t border-border/60 bg-muted/40 px-4 py-1.5 text-xs text-muted-foreground">
      <FooterHint
        keys={[['↑'], ['↓']]}
        label={t('auto.components.WorktreeJumpPalette.ac037cfac2', 'Move')}
      />
      <FooterHint
        keys={[['↵']]}
        label={t('auto.components.WorktreeJumpPalette.45def60329', 'Open')}
      />
      {taskSelected ? (
        <FooterHint
          keys={[[modKey, '↵']]}
          label={t('worktreeJumpPalette.taskCreate', 'Create workspace')}
        />
      ) : null}
      {scoped ? (
        <FooterHint keys={[['⌫']]} label={t('bots.palette.showEverything', 'Show everything')} />
      ) : (
        <FooterHint
          keys={[[t('worktreeJumpPalette.filter.tabKey', 'Tab')]]}
          label={t('auto.components.WorktreeJumpPalette.filterByType', 'Filter by type')}
        />
      )}
      {botsEnabled && !scoped ? (
        <FooterHint keys={[['@']]} label={t('bots.palette.footerBots', 'Bots')} />
      ) : null}
      <span className="ml-auto">
        <FooterHint
          keys={[[t('auto.components.WorktreeJumpPalette.66b5a67bee', 'Esc')]]}
          label={t('auto.components.WorktreeJumpPalette.75499e01d9', 'Close')}
        />
      </span>
    </div>
  )
}

export function WorktreeJumpPaletteLiveStatus({
  controller
}: {
  controller: WorktreeJumpPaletteController
}): React.JSX.Element {
  const t = useTranslate()
  const { scoped } = controller.botScope
  const resultCount = getWorktreeJumpPaletteResultCount(controller)
  return (
    <div aria-live="polite" className="sr-only">
      {scoped
        ? t('bots.palette.scopedStatus', 'Showing only bots. {{count}} results found.', {
            count: controller.selectableItems.filter((item) => item.type === 'extra').length,
            defaultValue_one: 'Showing only bots. {{count}} result found.'
          })
        : null}
      {!scoped && controller.filterActive
        ? `${t('worktreeJumpPalette.filter.ariaActiveCount', 'Filter: {{count}} active.', {
            count: getPaletteFilterSelectionCount(controller.filter),
            defaultValue_one: 'Filter: {{count}} active.'
          })} `
        : ''}
      {scoped
        ? null
        : controller.deferredQuery.trim()
          ? t('auto.components.WorktreeJumpPalette.resultsFound', '{{count}} results found.', {
              count: resultCount,
              defaultValue_one: '{{count}} result found.'
            })
          : t('auto.components.WorktreeJumpPalette.itemsAvailable', '{{count}} items available.', {
              count: resultCount,
              defaultValue_one: '{{count}} item available.'
            })}
      {controller.showCreateAction
        ? ` ${t('auto.components.WorktreeJumpPalette.createActionAvailable', 'Create worktree action available.')}`
        : ''}
    </div>
  )
}
