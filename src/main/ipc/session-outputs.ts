import { ipcMain } from 'electron'
import {
  readSessionOutputPreview,
  scanSessionOutputs
} from '../session-outputs/session-output-scan'
import { isTrustedUIRenderer } from './ui'

export function registerSessionOutputHandlers(): void {
  ipcMain.handle('sessionOutputs:list', (event) => {
    if (!isTrustedUIRenderer(event.sender)) {
      throw new Error('Untrusted sender')
    }
    return scanSessionOutputs()
  })
  ipcMain.handle('sessionOutputs:preview', (event, path: unknown) => {
    if (!isTrustedUIRenderer(event.sender) || typeof path !== 'string') {
      throw new Error('Invalid session output preview request')
    }
    return readSessionOutputPreview(path)
  })
}
