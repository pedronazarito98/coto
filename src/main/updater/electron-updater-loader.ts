import type * as ElectronUpdater from 'electron-updater'
import type { DownloadExecutorTask } from 'electron-updater/out/AppUpdater'
import { verifyMacUpdatePrivacy } from './mac-install/verify-mac-update-privacy'

export type ElectronAutoUpdater = typeof ElectronUpdater.autoUpdater

export function loadElectronAutoUpdater(): ElectronAutoUpdater {
  // Loading validates app.getVersion(); defer until packaged-update guards pass.
  const updater: typeof ElectronUpdater = require('electron-updater')
  if (process.platform !== 'darwin') {
    return updater.autoUpdater
  }

  class CotoMacUpdater extends updater.MacUpdater {
    protected override executeDownload(task: DownloadExecutorTask) {
      const { done } = task
      if (!done) {
        throw new Error('Missing macOS update staging callback')
      }
      // Both cached and fresh ZIPs reach this point before Squirrel can stage the update.
      return super.executeDownload({
        ...task,
        done: async (event) => {
          await verifyMacUpdatePrivacy(event.downloadedFile)
          return done(event)
        }
      })
    }
  }
  return new CotoMacUpdater()
}
