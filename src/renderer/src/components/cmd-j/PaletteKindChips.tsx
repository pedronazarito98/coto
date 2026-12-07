import type React from 'react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { PALETTE_KINDS, type PaletteKind } from './palette-kind-filter'

function paletteKindLabel(kind: PaletteKind, t: Translate): string {
  switch (kind) {
    case 'all':
      return t('auto.components.PaletteKindChips.all', 'All')
    case 'sessions':
      return t('auto.components.PaletteKindChips.sessions', 'Sessions')
    case 'worktrees':
      return t('auto.components.PaletteKindChips.worktrees', 'Worktrees')
    case 'files':
      return t('auto.components.PaletteKindChips.files', 'Files')
    case 'tasks':
      return t('auto.components.PaletteKindChips.tasks', 'PRs & issues')
    case 'actions':
      return t('auto.components.PaletteKindChips.actions', 'Actions')
  }
}

/** Tab in the input cycles these, so they stay out of the tab order and never take focus. */
export default function PaletteKindChips({
  kind,
  onKindChange
}: {
  kind: PaletteKind
  onKindChange: (next: PaletteKind) => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="px-4 pt-2.5 pb-1">
      <ToggleGroup
        type="single"
        variant="chip"
        size="xs"
        spacing={1.5}
        value={kind}
        onValueChange={(next) => {
          const nextKind = PALETTE_KINDS.find((value) => value === next)
          if (nextKind) {
            onKindChange(nextKind)
          }
        }}
        aria-label={t('auto.components.PaletteKindChips.label', 'Filter by type')}
      >
        {PALETTE_KINDS.map((value) => (
          <ToggleGroupItem
            key={value}
            value={value}
            tabIndex={-1}
            onMouseDown={(event) => event.preventDefault()}
          >
            {paletteKindLabel(value, t)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}
