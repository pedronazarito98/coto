import { ipcRenderer } from 'electron'
import type { PreloadApi } from '../../api-types'

export const sessionOutputsApi = {
  list: () => ipcRenderer.invoke('sessionOutputs:list'),
  preview: (path: string) => ipcRenderer.invoke('sessionOutputs:preview', path)
} satisfies PreloadApi['sessionOutputs']
