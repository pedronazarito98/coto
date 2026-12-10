import { ListTodo } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { useAutomationBacklogStatus } from '../automations/backlog/automation-backlog-client'
import { openAutomationBacklogDialog } from '../automations/backlog/AutomationBacklogDialog'

/** Opens this project's backlog; the count is what still waits to run. */
export function ProjectBacklogButton({ repoId }: { repoId: string | null }): React.JSX.Element {
  const t = useTranslate()
  const status = useAutomationBacklogStatus()
  const waiting = (status?.items ?? []).filter(
    (item) => item.repoId === repoId && (item.status === 'queued' || item.status === 'running')
  ).length
  return (
    <Button
      variant="outline"
      size="toolbar"
      disabled={!repoId}
      onClick={() => openAutomationBacklogDialog(repoId)}
    >
      <ListTodo className="size-3.5" />
      {t('auto.components.projectViews.backlog', 'Backlog')}
      {waiting > 0 ? <span className="text-muted-foreground tabular-nums">{waiting}</span> : null}
    </Button>
  )
}
