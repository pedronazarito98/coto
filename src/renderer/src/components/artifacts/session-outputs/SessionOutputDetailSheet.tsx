import * as VisuallyHidden from 'radix-ui/visually-hidden'
import { Copy, ExternalLink, FolderOpen, X } from 'lucide-react'
import { toast } from 'sonner'
import type { SessionOutputItem } from '../../../../../shared/session-outputs/session-output-types'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../../shared/execution-host/execution-host'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { CommentMarkdownAsync } from '@/components/comment-markdown/comment-markdown-lazy'
import { useTranslate } from '@/i18n/use-translate'
import { openClaudeAiPage } from '../claude-ai/claude-ai-artifact-links'
import { sessionOutputProject, stripMarkdownFrontmatter } from './session-output-display'
import { useSessionOutputPreview } from './use-session-output-preview'

function IconAction({
  label,
  onClick,
  children
}: {
  label: string
  onClick: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-toolbar"
          aria-label={label}
          onClick={onClick}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={6}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

function PreviewMessage({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex flex-1 items-center justify-center p-8 text-center text-xs text-muted-foreground">
      {children}
    </div>
  )
}

function SessionOutputPreviewBody({ item }: { item: SessionOutputItem }): React.JSX.Element {
  const t = useTranslate()
  const { preview, failed } = useSessionOutputPreview(item.path)
  if (!item.path) {
    return (
      <PreviewMessage>
        {t(
          'auto.components.artifacts.SessionOutputs.claudeOnly',
          'This artifact lives on claude.ai.'
        )}
      </PreviewMessage>
    )
  }
  if (failed || preview?.kind === 'missing') {
    return (
      <PreviewMessage>
        {t('auto.components.artifacts.SessionOutputs.missing', 'This file is no longer on disk.')}
      </PreviewMessage>
    )
  }
  if (!preview) {
    return (
      <PreviewMessage>
        <LoadingSpinner />
      </PreviewMessage>
    )
  }
  if (preview.kind === 'too-large') {
    return (
      <PreviewMessage>
        {t(
          'auto.components.artifacts.SessionOutputs.tooLarge',
          'Too large to preview here. Open it in its app instead.'
        )}
      </PreviewMessage>
    )
  }
  if (preview.kind === 'image') {
    return (
      <div className="scrollbar-sleek flex min-h-0 flex-1 items-center justify-center overflow-auto bg-muted p-6">
        <img
          src={preview.dataUrl}
          alt={item.name}
          className="max-h-full max-w-full object-contain"
        />
      </div>
    )
  }
  if (item.kind === 'html') {
    // No scripts or same-origin: a page a session wrote must not reach Coto's renderer.
    return (
      <iframe
        title={item.name}
        sandbox=""
        srcDoc={preview.text}
        className="min-h-0 flex-1 bg-white"
      />
    )
  }
  return (
    <div className="scrollbar-sleek min-h-0 flex-1 overflow-auto px-8 py-6">
      <CommentMarkdownAsync
        content={stripMarkdownFrontmatter(preview.text)}
        variant="document"
        className="mx-auto max-w-3xl"
      />
    </div>
  )
}

export function SessionOutputDetailSheet({
  item,
  onClose
}: {
  item: SessionOutputItem | null
  onClose: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const copyPath = (value: string): void => {
    void window.api.ui.writeClipboardText(value).then(
      () => toast.success(t('auto.components.artifacts.SessionOutputs.copied', 'Copied')),
      () => toast.error(t('auto.components.artifacts.SessionOutputs.copyFailed', 'Could not copy'))
    )
  }
  return (
    <Sheet open={item !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="h-full w-[min(72rem,calc(100vw-var(--mac-traffic-lights-width,0px)))] max-w-none sm:max-w-[min(72rem,calc(100vw-var(--mac-traffic-lights-width,0px)))]"
      >
        {item ? (
          <div className="flex h-full min-h-0 flex-col">
            <VisuallyHidden.Root asChild>
              <SheetDescription>
                {t(
                  'auto.components.artifacts.SessionOutputs.sheetDescription',
                  'Preview a file a session made.'
                )}
              </SheetDescription>
            </VisuallyHidden.Root>
            <header className="flex h-13 shrink-0 items-center gap-2 border-b border-border px-4">
              <div className="min-w-0 flex-1">
                <div className="truncate">
                  <SheetTitle>{item.name}</SheetTitle>
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {[item.sessionTitle, sessionOutputProject(item)].filter(Boolean).join(' · ')}
                </p>
              </div>
              {item.url ? (
                <IconAction
                  label={t(
                    'auto.components.artifacts.SessionOutputs.openClaude',
                    'Open on claude.ai'
                  )}
                  onClick={() => item.url && openClaudeAiPage(item.url)}
                >
                  <ExternalLink className="size-4" />
                </IconAction>
              ) : null}
              {item.path ? (
                <>
                  <IconAction
                    label={t(
                      'auto.components.artifacts.SessionOutputs.openApp',
                      'Open in default app'
                    )}
                    onClick={() =>
                      item.path &&
                      void window.api.shell.openPath(item.path, LOCAL_EXECUTION_HOST_ID)
                    }
                  >
                    <ExternalLink className="size-4" />
                  </IconAction>
                  <IconAction
                    label={t('auto.components.artifacts.SessionOutputs.reveal', 'Show in folder')}
                    onClick={() =>
                      item.path &&
                      void window.api.shell.openInFileManager(item.path, LOCAL_EXECUTION_HOST_ID)
                    }
                  >
                    <FolderOpen className="size-4" />
                  </IconAction>
                </>
              ) : null}
              <IconAction
                label={t('auto.components.artifacts.SessionOutputs.copyLocation', 'Copy location')}
                onClick={() => copyPath(item.url ?? item.path ?? '')}
              >
                <Copy className="size-4" />
              </IconAction>
              <IconAction
                label={t('auto.components.artifacts.SessionOutputs.close', 'Close')}
                onClick={onClose}
              >
                <X className="size-4" />
              </IconAction>
            </header>
            <SessionOutputPreviewBody item={item} />
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
