import { useState, useSyncExternalStore } from 'react'
import { X } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { DialogCancel, DialogError } from '@/components/ui/dialog-parts'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { isGitRepoKind } from '../../../../../shared/repository/repo-kind'
import {
  automationBacklogItemTitle,
  normalizeAutomationBacklogSettings
} from '../../../../../shared/automations/backlog/automation-backlog-types'
import {
  addAutomationBacklogItem,
  removeAutomationBacklogItem,
  useAutomationBacklogStatus
} from './automation-backlog-client'

type DialogRequest = { repoId: string | null; key: number }

let request: DialogRequest | null = null
const listeners = new Set<() => void>()

function setRequest(next: DialogRequest | null): void {
  request = next
  for (const listener of listeners) {
    listener()
  }
}

/** Opens the backlog dialog, on `repoId`'s queue when given. */
export function openAutomationBacklogDialog(repoId: string | null = null): void {
  setRequest({ repoId, key: (request?.key ?? 0) + 1 })
}

/** The error to show, or null once the item is queued. */
async function addBacklogItemFromForm(
  repoId: string,
  prompt: string,
  priority: string
): Promise<string | null> {
  const parsed = priority.trim() === '' ? undefined : Math.round(Number(priority))
  try {
    await addAutomationBacklogItem({
      repoId,
      prompt,
      ...(parsed !== undefined && Number.isFinite(parsed) ? { priority: parsed } : {})
    })
    return null
  } catch (caught) {
    return caught instanceof Error ? caught.message : String(caught)
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function AutomationBacklogDialogHost(): React.JSX.Element | null {
  const current = useSyncExternalStore(subscribe, () => request)
  if (!current) {
    return null
  }
  return (
    <AutomationBacklogDialog
      key={current.key}
      initialRepoId={current.repoId}
      onClose={() => setRequest(null)}
    />
  )
}

function AutomationBacklogDialog({
  initialRepoId,
  onClose
}: {
  initialRepoId: string | null
  onClose: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const repos = useAppStore((s) => s.repos).filter(isGitRepoKind)
  const settings = useAppStore((s) => s.settings)
  const openSettingsTarget = useAppStore((s) => s.openSettingsTarget)
  const openSettingsPage = useAppStore((s) => s.openSettingsPage)
  const enabled = normalizeAutomationBacklogSettings(settings?.automationBacklog).enabled
  const status = useAutomationBacklogStatus()
  const [repoId, setRepoId] = useState(
    repos.find((repo) => repo.id === initialRepoId)?.id ?? repos[0]?.id ?? ''
  )
  const [prompt, setPrompt] = useState('')
  const [priority, setPriority] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const queue = (status?.items ?? []).filter(
    (item) => item.repoId === repoId && (item.status === 'queued' || item.status === 'running')
  )
  const canSubmit = Boolean(repoId) && prompt.trim().length > 0 && !busy

  const submit = async (): Promise<void> => {
    if (!canSubmit) {
      return
    }
    setBusy(true)
    setError(null)
    const failure = await addBacklogItemFromForm(repoId, prompt, priority)
    setBusy(false)
    if (failure) {
      setError(failure)
      return
    }
    toast.success(t('auto.components.automations.backlog.added', 'Added to the backlog'))
    setPrompt('')
    setPriority('')
  }

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent size="form" busy={busy}>
        <DialogHeader>
          <DialogTitle>{t('auto.components.automations.backlog.title', 'Backlog')}</DialogTitle>
          <DialogDescription>
            {t(
              'auto.components.automations.backlog.description',
              'Small tasks Coto runs on quota you would otherwise lose. Each one gets a fresh worktree and ends in a draft pull request.'
            )}
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            void submit()
          }}
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="backlog-repo">
              {t('auto.components.automations.backlog.project', 'Project')}
            </Label>
            <Select value={repoId} onValueChange={setRepoId}>
              <SelectTrigger id="backlog-repo" className="w-full">
                <SelectValue
                  placeholder={t('auto.components.automations.backlog.noProject', 'No project')}
                />
              </SelectTrigger>
              <SelectContent>
                {repos.map((repo) => (
                  <SelectItem key={repo.id} value={repo.id}>
                    {repo.displayName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="backlog-prompt">
              {t('auto.components.automations.backlog.prompt', 'Task')}
            </Label>
            <Textarea
              id="backlog-prompt"
              autoFocus
              rows={4}
              value={prompt}
              placeholder={t(
                'auto.components.automations.backlog.promptPlaceholder',
                'Describe a small, self-contained change'
              )}
              onChange={(event) => setPrompt(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                  event.preventDefault()
                  void submit()
                }
              }}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="backlog-priority">
              {t('auto.components.automations.backlog.priority', 'Priority (optional)')}
            </Label>
            <Input
              id="backlog-priority"
              type="number"
              step={1}
              className="w-28"
              value={priority}
              placeholder="0"
              onChange={(event) => setPriority(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              {t(
                'auto.components.automations.backlog.priorityHelp',
                'Higher runs first. Same priority runs oldest first.'
              )}
            </p>
          </div>
          {queue.length > 0 ? (
            <div className="flex flex-col gap-1">
              <p className="text-xs font-medium text-muted-foreground">
                {t('auto.components.automations.backlog.queue', 'In this project’s backlog')}
              </p>
              <ul className="flex flex-col">
                {queue.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center gap-2 rounded-md py-1 pr-1 text-[13px]"
                  >
                    <span className="min-w-0 flex-1 truncate">
                      {automationBacklogItemTitle(item)}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {item.status === 'running'
                        ? t('auto.components.automations.backlog.running', 'Running')
                        : t('auto.components.automations.backlog.queued', 'Queued')}
                    </span>
                    {item.status === 'queued' ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label={t('auto.components.automations.backlog.remove', 'Remove')}
                        onClick={() => void removeAutomationBacklogItem(item.id)}
                      >
                        <X className="size-3.5" />
                      </Button>
                    ) : (
                      // Keeps the status column aligned with removable rows.
                      <span className="size-6 shrink-0" aria-hidden />
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {enabled ? null : (
            <p className="text-xs text-muted-foreground">
              {t(
                'auto.components.automations.backlog.off',
                'The backlog is off, so items wait until you turn it on.'
              )}{' '}
              <button
                type="button"
                className="text-foreground underline-offset-2 hover:underline"
                onClick={() => {
                  onClose()
                  openSettingsTarget({ pane: 'automations', repoId: null })
                  openSettingsPage()
                }}
              >
                {t('auto.components.automations.backlog.openSettings', 'Open settings')}
              </button>
            </p>
          )}
          {error ? <DialogError>{error}</DialogError> : null}
          <DialogFooter>
            <DialogCancel>{t('auto.components.automations.backlog.close', 'Close')}</DialogCancel>
            <Button type="submit" size="sm" disabled={!canSubmit}>
              {t('auto.components.automations.backlog.add', 'Add to backlog')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
