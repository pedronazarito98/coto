import { app, ipcMain } from 'electron'
import { isTrustedUIRenderer } from '../ipc/ui'

export function registerTriageFolderHandler(): void {
  ipcMain.handle('app:prepareTriageFolder', async (event): Promise<string> => {
    if (!isTrustedUIRenderer(event.sender)) {
      throw new Error('Triage folder request unavailable')
    }
    const [
      { prepareTriageFolder },
      { getLogsDirectory },
      { getCrashpadDumpDirectory },
      { getCanonicalUserDataPath }
    ] = await Promise.all([
      import('../../shared/triage/triage-folder'),
      import('../observability/logs-directory'),
      import('../crash-reporting/capture/crashpad-capture'),
      import('../persistence/loading-store/user-data-path')
    ])
    // Captured before app.setName, which can change the folder's casing on Linux.
    const userDataPath = getCanonicalUserDataPath()
    return prepareTriageFolder({
      parentPath: userDataPath,
      version: app.getVersion(),
      platform: process.platform,
      userDataPath,
      logsPath: getLogsDirectory(),
      crashDumpsPath: getCrashpadDumpDirectory() ?? app.getPath('crashDumps')
    })
  })
}
