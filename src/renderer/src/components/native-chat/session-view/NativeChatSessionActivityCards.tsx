import { HomeRailCard } from '@/components/home/home-card'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { useNow } from '@/lib/window-activity/use-now'
import { contextUsageRingReadout } from '../../../../../shared/native-chat/native-chat-context-usage-summary'
import { formatNativeChatDuration } from '../../../../../shared/native-chat/transcript/turns/native-chat-turn-status'
import type { NativeChatSubagentEntry } from '../../../../../shared/native-chat/native-chat-types'
import { NativeChatSubagentStatusIcon } from '../subagents/NativeChatSubagentStatusIcon'
import { useNativeChatContextUsageSummary } from '../usage/use-native-chat-context-usage-summary'
import type { NativeChatSessionViewState } from './native-chat-session-view-types'

/** The details column's live cards: the session's subagents and how full its context is. */
export function NativeChatSessionActivityCards({
  session
}: {
  session: NativeChatSessionViewState
}): React.JSX.Element {
  const subagents = [...session.subagentRoster.values()].map((row) => row.entry)
  return (
    <>
      {subagents.length > 0 ? <SubagentsCard subagents={subagents} /> : null}
      <ContextCard session={session} />
    </>
  )
}

function SubagentsCard({
  subagents
}: {
  subagents: readonly NativeChatSubagentEntry[]
}): React.JSX.Element {
  const t = useTranslate()
  const now = useNow(
    1000,
    subagents.some((agent) => agent.state === 'working')
  )
  return (
    <HomeRailCard
      title={t('auto.components.sessionView.subagents', 'Subagents')}
      extra={<span className="tabular-nums">{subagents.length}</span>}
    >
      {subagents.map((agent) => (
        <div key={agent.id} className="flex min-h-6.5 min-w-0 items-center gap-2 text-sm">
          <NativeChatSubagentStatusIcon state={agent.state} />
          <span className="min-w-0 truncate">{agent.agentType ?? agent.label}</span>
          <span className="ml-auto shrink-0 text-xs text-muted-foreground tabular-nums">
            {subagentDuration(agent, now)}
          </span>
        </div>
      ))}
    </HomeRailCard>
  )
}

function subagentDuration(agent: NativeChatSubagentEntry, now: number): string | null {
  if (typeof agent.startedAt !== 'number') {
    return null
  }
  const end = agent.state === 'working' ? now : (agent.settledAt ?? now)
  return formatNativeChatDuration((end - agent.startedAt + (agent.earlierRunsMs ?? 0)) / 1000)
}

function ContextCard({
  session
}: {
  session: NativeChatSessionViewState
}): React.JSX.Element | null {
  const t = useTranslate()
  const summary = useNativeChatContextUsageSummary(session.transport)
  if (!summary) {
    return null
  }
  const readout = contextUsageRingReadout(summary)
  return (
    <HomeRailCard
      title={t('auto.components.sessionView.context', 'Context')}
      extra={<span className="tabular-nums">{Math.round(readout.filled)}%</span>}
    >
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            'h-full rounded-full',
            readout.critical ? 'bg-destructive' : 'bg-muted-foreground/60'
          )}
          style={{ width: `${readout.filled}%` }}
        />
      </div>
      {readout.tokens ? (
        <div className="text-xs text-muted-foreground">
          {t('auto.components.sessionView.contextTokens', '{{used}} of {{window}} tokens', {
            used: readout.tokens.used,
            window: readout.tokens.window
          })}
        </div>
      ) : null}
    </HomeRailCard>
  )
}
