import { AgentStateDot } from '@/components/agent/status/AgentStateDot'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { useNow } from '@/lib/window-activity/use-now'
import { formatNativeChatDuration } from '../../../../../shared/native-chat/transcript/turns/native-chat-turn-status'

/** The header's live state: a working turn with its clock, or a prompt waiting on the person. */
export function NativeChatSessionStatusPill({
  isWorking,
  workingStartedAt,
  waiting
}: {
  isWorking: boolean
  workingStartedAt: number | null | undefined
  waiting: boolean
}): React.JSX.Element | null {
  const t = useTranslate()
  const now = useNow(1000, isWorking && typeof workingStartedAt === 'number')
  if (!waiting && !isWorking) {
    return null
  }
  const label = waiting
    ? t('auto.components.sessionView.status.waiting', 'Waiting for you')
    : t('auto.components.sessionView.status.working', 'Working')
  const elapsed =
    !waiting && typeof workingStartedAt === 'number'
      ? formatNativeChatDuration((now - workingStartedAt) / 1000)
      : null
  return (
    <span
      title={label}
      className={cn(
        'inline-flex h-6.5 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap @max-xl:px-2',
        waiting
          ? 'border-agent-question/25 bg-agent-question/5 text-agent-question-text'
          : 'border-status-warning-border bg-status-warning-background text-status-warning-text'
      )}
    >
      <AgentStateDot state={waiting ? 'waiting' : 'working'} size="sm" title={null} />
      <span className="@max-xl:sr-only">{label}</span>
      {elapsed ? (
        <span className="tabular-nums @max-2xs:hidden">
          <span className="@max-xl:hidden">· </span>
          {elapsed}
        </span>
      ) : null}
    </span>
  )
}
