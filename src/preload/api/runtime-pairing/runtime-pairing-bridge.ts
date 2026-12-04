import { ipcRenderer } from 'electron'
import type { PreloadApi } from '../../api-types'

export const runtimePairingApi = {
  listNetworkInterfaces: () => ipcRenderer.invoke('runtimePairing:listNetworkInterfaces'),
  getPairingUrl: (args) => ipcRenderer.invoke('runtimePairing:getPairingUrl', args),
  listAccessGrants: () => ipcRenderer.invoke('runtimePairing:listAccessGrants'),
  revokeAccess: (args) => ipcRenderer.invoke('runtimePairing:revokeAccess', args),
  onGrantsChanged: (callback) => {
    const listener = (): void => callback()
    ipcRenderer.on('runtimePairing:grantsChanged', listener)
    return () => ipcRenderer.removeListener('runtimePairing:grantsChanged', listener)
  }
} satisfies PreloadApi['runtimePairing']
