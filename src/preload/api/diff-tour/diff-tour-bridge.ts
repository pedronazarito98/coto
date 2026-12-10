import { ipcRenderer } from 'electron'
import type { DiffTourApi } from './diff-tour-api'

export const diffTourApi: DiffTourApi = {
  generatePlan: (request) => ipcRenderer.invoke('diffTour:generatePlan', request),
  reviewSecondOpinion: (request) => ipcRenderer.invoke('diffTour:secondOpinion', request),
  cancel: (requestId) => ipcRenderer.invoke('diffTour:cancel', requestId)
}
