import { useEffect, useMemo } from 'react'
import { LifeBuoy } from 'lucide-react'
import { useAppStore } from '@/store/index'
import { readNativeDetectedAgents } from '@/store/slices/agent-inventory/local-detected-agent-store-state'
import { translate } from '@/i18n/i18n'
import type { Translate } from '@/i18n/use-translate'
import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import type { TuiAgent } from '../../../../shared/agent-launch/catalog/tui-agent'
import type { CmdJQuickAction } from './quick-actions'

/** One "Triage an issue" entry per installed agent, so the user picks the agent in the palette itself. */
export function buildTriageQuickActions(
  detectedAgentIds: readonly TuiAgent[] | null,
  t: Translate = translate
): CmdJQuickAction[] {
  return (detectedAgentIds ?? []).map((agent) => {
    const agentLabel = getAgentLabel(agent)
    return {
      id: `triage-issue:${agent}`,
      kind: 'action',
      title: t('auto.components.cmd.j.triage.title', 'Triage an Issue with {{agent}}', {
        agent: agentLabel
      }),
      description: t(
        'auto.components.cmd.j.triage.description',
        'Let your agent investigate a Coto problem using its logs, crash reports and source.'
      ),
      icon: LifeBuoy,
      verbKeywords: [
        t('auto.components.cmd.j.triage.verbs.triage', 'triage'),
        t('auto.components.cmd.j.triage.verbs.reportBug', 'report bug'),
        t('auto.components.cmd.j.triage.verbs.issue', 'issue'),
        agentLabel
      ],
      // Triage reads this machine's Coto logs; a paired web client has no local app data.
      isAvailable: (ctx) =>
        ctx.runtimeMode === 'local-desktop'
          ? { available: true }
          : { available: false, reason: 'client-action-unsupported' },
      run: async (ctx) => {
        if (ctx.runtimeMode !== 'local-desktop') {
          return { status: 'unavailable', reason: 'client-action-unsupported' }
        }
        const { launchTriageAgent } = await import('@/lib/triage/launch-triage-agent')
        void launchTriageAgent(agent)
        return { status: 'ok' }
      }
    }
  })
}

/** Triage runs on this computer, so it lists this computer's agents, not the workspace's (WSL, remote). */
export function useTriageQuickActions(): CmdJQuickAction[] {
  const ensureNativeDetectedAgents = useAppStore((state) => state.ensureNativeDetectedAgents)
  const detectedAgentIds = useAppStore(readNativeDetectedAgents)
  const disabledAgents = useAppStore((state) => state.settings?.disabledTuiAgents)
  // Settings changes clear the inventory; probe again after the palette paints, never in its opening commit.
  useEffect(() => {
    if (detectedAgentIds !== null) {
      return
    }
    const timer = setTimeout(() => {
      try {
        void ensureNativeDetectedAgents().catch(() => {})
      } catch {
        // No preflight bridge (web client, tests): the entries stay hidden.
      }
    }, 0)
    return () => clearTimeout(timer)
  }, [detectedAgentIds, ensureNativeDetectedAgents])
  return useMemo(
    () =>
      buildTriageQuickActions(
        detectedAgentIds?.filter((agent) => !disabledAgents?.includes(agent)) ?? null
      ),
    [detectedAgentIds, disabledAgents]
  )
}
