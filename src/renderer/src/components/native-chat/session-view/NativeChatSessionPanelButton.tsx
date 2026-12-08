import { PanelRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'

/** Opens or closes the right panel beside the session. */
export function NativeChatSessionPanelButton(): React.JSX.Element {
  const t = useTranslate()
  const open = useAppStore((state) => state.rightSidebarOpen)
  const toggle = useAppStore((state) => state.toggleRightSidebar)
  return (
    <Button
      type="button"
      variant="outline"
      size="toolbar"
      aria-pressed={open}
      onClick={(event) => {
        event.stopPropagation()
        toggle()
      }}
    >
      <PanelRight className="size-3.5" aria-hidden />
      {open
        ? t('auto.components.sessionView.closePanel', 'Close panel')
        : t('auto.components.sessionView.openPanel', 'Panel')}
    </Button>
  )
}
