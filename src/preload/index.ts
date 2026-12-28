import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { SyncResultEvent, TrainexApi } from '../shared/api'

function listen<T>(channel: string, callback: (payload: T) => void): () => void {
  const handler = (_event: IpcRendererEvent, payload: T): void => callback(payload)
  ipcRenderer.on(channel, handler)
  return () => ipcRenderer.removeListener(channel, handler)
}

const api: TrainexApi = {
  openIcsFile: () => ipcRenderer.invoke('open-ics-file'),
  loadLastIcs: () => ipcRenderer.invoke('load-last-ics'),
  clearCache: () => ipcRenderer.invoke('clear-cache'),
  clearAllData: () => ipcRenderer.invoke('clear-all-data'),
  setTroubleshooting: (enabled) => ipcRenderer.invoke('troubleshooting:set', enabled),
  syncTrainexIcs: (login) => ipcRenderer.invoke('sync-trainex-ics', login),
  syncTrainexIcsSaved: (date) => ipcRenderer.invoke('sync-trainex-ics-saved', date),
  onSyncStatus: (callback) =>
    listen<{ text: string }>('sync-status', (payload) => callback(payload.text)),
  onSyncResult: (callback) => listen<SyncResultEvent>('sync-result', callback),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (input) => ipcRenderer.invoke('settings:set', input),
  exportFile: (file) => ipcRenderer.invoke('export-file', file)
}

contextBridge.exposeInMainWorld('api', api)
