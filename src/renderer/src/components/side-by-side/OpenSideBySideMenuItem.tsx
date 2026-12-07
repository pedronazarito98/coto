import { Columns2 } from 'lucide-react'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { openWorkspaceSideBySide } from '@/lib/workspace/side-by-side/side-by-side-actions'

/** Sidebar row action: show this workspace in a column beside the active one. */
export function OpenSideBySideMenuItem({
  workspaceId,
  disabled
}: {
  workspaceId: string
  disabled?: boolean
}): React.JSX.Element | null {
  const t = useTranslate()
  const isActive = useAppStore((state) => state.activeWorktreeId === workspaceId)
  const hasActive = useAppStore((state) => state.activeWorktreeId !== null)
  if (!hasActive) {
    return null
  }
  return (
    <DropdownMenuItem
      onSelect={() => openWorkspaceSideBySide(workspaceId)}
      disabled={disabled || isActive}
    >
      <Columns2 className="size-3.5" />
      {t('components.sideBySide.open', 'Open side by side')}
    </DropdownMenuItem>
  )
}
