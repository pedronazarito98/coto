import {
  dashboardCardDisplayState,
  type DashboardCard
} from '../../../../shared/agent-status/presentation/dashboard-snapshot'
import type { Translate } from '@/i18n/use-translate'

export type HomeSessionState = 'attention' | 'working' | 'unread' | 'done' | 'idle' | 'failed'

export function homeSessionState(card: DashboardCard): HomeSessionState {
  const display = dashboardCardDisplayState(card)
  if (display === 'failed' || display === 'interrupted') {
    return 'failed'
  }
  switch (card.bucket) {
    case 'attention':
      return 'attention'
    case 'working':
      return 'working'
    case 'done':
      return card.unseen ? 'unread' : 'done'
    case 'idle':
      return 'idle'
  }
}

export function homeSessionStateLabel(state: HomeSessionState, t: Translate): string {
  switch (state) {
    case 'attention':
      return t('auto.components.home.state.attention', 'Waiting for you')
    case 'working':
      return t('auto.components.home.state.working', 'In progress')
    case 'unread':
      return t('auto.components.home.state.unread', 'Unread')
    case 'done':
      return t('auto.components.home.state.done', 'Done')
    case 'idle':
      return t('auto.components.home.state.idle', 'Idle')
    case 'failed':
      return t('auto.components.home.state.failed', 'Failed')
  }
}

export const HOME_SESSION_STATE_TEXT: Record<HomeSessionState, string> = {
  attention: 'text-agent-question-text',
  working: 'text-status-warning-text',
  unread: 'text-unread',
  done: 'text-status-success',
  idle: 'text-muted-foreground',
  failed: 'text-destructive'
}

export function homeSessionTitle(card: DashboardCard): string {
  return card.conversationName || card.task || card.worktreeName
}
