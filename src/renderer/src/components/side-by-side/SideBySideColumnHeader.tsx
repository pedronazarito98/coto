import { X } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { closeSideBySideColumn } from '@/lib/workspace/side-by-side/side-by-side-actions'
import { useSideBySideWorkspaceName } from './use-side-by-side-workspaces'

export function SideBySideColumnHeader({
  workspaceId,
  isActive,
  className
}: {
  workspaceId: string
  isActive: boolean
  className: string
}): React.JSX.Element {
  const t = useTranslate()
  const name = useSideBySideWorkspaceName(workspaceId)
  const closeLabel = t('components.sideBySide.closeColumn', 'Close column')
  return (
    <div
      className={cn(
        'absolute flex h-8 items-center gap-2 border-b border-border bg-background pr-1 pl-3',
        className
      )}
      data-side-by-side-column-header={workspaceId}
    >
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
    </div>
  )
}
