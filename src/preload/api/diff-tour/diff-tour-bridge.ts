import { ipcRenderer } from 'electron'
import type { DiffTourApi } from './diff-tour-api'

export const diffTourApi: DiffTourApi = {
  generatePlan: (request) => ipcRenderer.invoke('diffTour:generatePlan', request),
  cancel: (requestId) => ipcRenderer.invoke('diffTour:cancel', requestId)
}
