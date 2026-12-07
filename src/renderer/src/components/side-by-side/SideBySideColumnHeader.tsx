import { X } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { closeSideBySideColumn } from '@/lib/workspace/side-by-side/side-by-side-actions'
import { useSideBySideWorkspaceName } from './use-side-by-side-workspaces'

// Why: the header sits in the titlebar row, so it keeps the window controls at each edge clickable.
const LEFT_TITLEBAR_RESERVE: React.CSSProperties = {
  width: 'var(--collapsed-sidebar-header-width)',
  WebkitAppRegion: 'no-drag'
} as React.CSSProperties
const RIGHT_TITLEBAR_RESERVE: React.CSSProperties = {
  width: 'calc(40px + var(--window-controls-width, 0px))',
  WebkitAppRegion: 'no-drag'
} as React.CSSProperties

export function SideBySideColumnHeader({
  workspaceId,
  isActive,
  edge
}: {
  workspaceId: string
  isActive: boolean
  edge: 'left' | 'right'
}): React.JSX.Element {
  const t = useTranslate()
  const name = useSideBySideWorkspaceName(workspaceId)
  const reservesLeft = useAppStore((state) => edge === 'left' && !state.sidebarOpen)
  const reservesRight = useAppStore((state) => edge === 'right' && !state.rightSidebarOpen)
  const closeLabel = t('components.sideBySide.closeColumn', 'Close column')
  return (
    <div
      className={cn(
        'absolute top-0 flex h-8 w-1/2 items-center gap-2 border-b border-border bg-background pr-1 pl-3',
        edge === 'left' ? 'left-0' : 'right-0 border-l'
      )}
      data-side-by-side-column-header={workspaceId}
    >
      {reservesLeft ? <div className="-ml-3 shrink-0" style={LEFT_TITLEBAR_RESERVE} /> : null}
      <span
        className={cn(
          'min-w-0 flex-1 truncate text-xs font-medium',
          isActive ? 'text-foreground' : 'text-muted-foreground'
        )}
      >
        {name ?? workspaceId}
      </span>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={closeLabel}
            data-side-by-side-close=""
            onClick={(event) => {
              event.stopPropagation()
              closeSideBySideColumn(workspaceId)
            }}
          >
            <X className="size-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={4}>
          {closeLabel}
        </TooltipContent>
      </Tooltip>
      {reservesRight ? <div className="-mr-1 shrink-0" style={RIGHT_TITLEBAR_RESERVE} /> : null}
    </div>
  )
}
