import { useState } from 'react'
import { Columns2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { openWorkspaceSideBySide } from '@/lib/workspace/side-by-side/side-by-side-actions'
import { selectSideBySideCompanionId } from '@/lib/workspace/side-by-side/side-by-side-workspaces'
import {
  collectSideBySideWorkspaceChoices,
  type SideBySideWorkspaceChoice
} from './use-side-by-side-workspaces'
import {
  nativeChatHeaderButtonStyle,
  type NativeChatHeaderButtonChrome
} from '../native-chat/pane/actions/native-chat-header-button-chrome'

/** Chat header action: pick another workspace to show beside this one. */
export function OpenSideBySideHeaderButton({
  workspaceId,
  chrome
}: {
  workspaceId: string
  chrome?: NativeChatHeaderButtonChrome
}): React.JSX.Element | null {
  const t = useTranslate()
  const buttonStyle = nativeChatHeaderButtonStyle(chrome)
  const [open, setOpen] = useState(false)
  const shown = useAppStore(
    (state) => state.activeWorktreeId === workspaceId && selectSideBySideCompanionId(state) === null
  )
  const [choices, setChoices] = useState<SideBySideWorkspaceChoice[]>([])
  if (!shown) {
    return null
  }
  const label = t('components.sideBySide.open', 'Open side by side')
  return (
    <DropdownMenu
      open={open}
      onOpenChange={(next) => {
        // Snapshot on open: subscribing would re-render on every workspace visit.
        if (next) {
          setChoices(collectSideBySideWorkspaceChoices(useAppStore.getState(), workspaceId))
        }
        setOpen(next)
      }}
      modal={false}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant={buttonStyle.variant}
              size={buttonStyle.size}
              aria-label={label}
              onClick={(event) => event.stopPropagation()}
            >
              <Columns2 className={buttonStyle.iconClassName} />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={4}>
          {label}
        </TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="max-w-72 min-w-52">
        <DropdownMenuLabel>{label}</DropdownMenuLabel>
        {choices.length === 0 ? (
          <DropdownMenuItem disabled>
            {t('components.sideBySide.noOtherWorkspaces', 'No other workspaces')}
          </DropdownMenuItem>
        ) : (
          choices.map((choice) => (
            <DropdownMenuItem key={choice.id} onSelect={() => openWorkspaceSideBySide(choice.id)}>
              <span className="truncate">{choice.name}</span>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
