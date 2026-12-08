import { PanelRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'

/** Opens or closes the right panel beside the session. */
export function NativeChatSessionPanelButton(): React.JSX.Element {
  const t = useTranslate()
  const open = useAppStore((state) => state.rightSidebarOpen)
  const toggle = useAppStore((state) => state.toggleRightSidebar)
  const label = open
    ? t('auto.components.sessionView.closePanel', 'Close panel')
    : t('auto.components.sessionView.openPanel', 'Panel')
  return (
    <Button
      type="button"
      variant="outline"
      size="toolbar"
      aria-label={label}
      title={label}
      aria-pressed={open}
      onClick={(event) => {
        event.stopPropagation()
        toggle()
      }}
    >
      <PanelRight className="size-3.5" aria-hidden />
      {/* Narrow panes keep the icon so the chat's title stays readable. */}
      <span className="@max-2xl:sr-only">{label}</span>
    </Button>
  )
}
