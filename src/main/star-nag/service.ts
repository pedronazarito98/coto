import { ipcMain } from 'electron'
import type { IpcHandleRegistrar } from '../ipc/lazy-ipc-handle-group'
import type { Store } from '../persistence/loading-store/store'
import type { StatsCollector } from '../stats/collector'
import type { AgentValueMomentPreparation } from './agent-value-moment'

// Coto never prompts for GitHub stars or queries star state.
export class StarNagService {
  constructor(_store: Store, _stats: StatsCollector) {}

  start(): void {}

  stop(): void {}

  registerIpcHandlers(ipc: IpcHandleRegistrar = ipcMain): void {
    ipc.handle('star-nag:dismiss', () => undefined)
    ipc.handle('star-nag:later', () => undefined)
    ipc.handle('star-nag:complete', () => undefined)
    ipc.handle('star-nag:disable', () => undefined)
    ipc.handle('star-nag:openWeb', () => undefined)
    ipc.handle('star-nag:starOrca', () => Promise.resolve(false))
    ipc.handle('star-nag:forceShow', () => undefined)
    ipc.handle('star-nag:agentValueMoment', (): Promise<AgentValueMomentPreparation> =>
      Promise.resolve({ status: 'skipped' })
    )
    ipc.handle('star-nag:showAgentValueMoment', () => undefined)
    ipc.handle('star-nag:onboardingCompleted', () => Promise.resolve())
  }
}
