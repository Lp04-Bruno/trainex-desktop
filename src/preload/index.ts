import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { SyncProblem, SyncResultEvent, TrainexApi, UpdateState } from '../shared/api'

function listen<T>(channel: string, callback: (payload: T) => void): () => void {
  const handler = (_event: IpcRendererEvent, payload: T): void => callback(payload)
  ipcRenderer.on(channel, handler)
  return () => ipcRenderer.removeListener(channel, handler)
}

const api: TrainexApi = {
  pageDrawn: () => ipcRenderer.invoke('page-drawn'),
  loadLastIcs: () => ipcRenderer.invoke('load-last-ics'),
  importCalendar: () => ipcRenderer.invoke('calendars:import'),
  loadCalendars: () => ipcRenderer.invoke('calendars:load'),
  hideCalendar: (choice) => ipcRenderer.invoke('calendars:hide', choice),
  removeCalendar: (id) => ipcRenderer.invoke('calendars:remove', id),
  clearCache: () => ipcRenderer.invoke('clear-cache'),
  clearAllData: () => ipcRenderer.invoke('clear-all-data'),
  setTroubleshooting: (enabled) => ipcRenderer.invoke('troubleshooting:set', enabled),
  setTheme: (theme) => ipcRenderer.invoke('theme:set', theme),
  setAnimations: (enabled) => ipcRenderer.invoke('animations:set', enabled),
  setNotifyChanges: (enabled) => ipcRenderer.invoke('notify-changes:set', enabled),
  setKeepRunning: (enabled) => ipcRenderer.invoke('keep-running:set', enabled),
  askToKeepRunning: () => ipcRenderer.invoke('keep-running:ask'),
  syncTrainexIcs: (login) => ipcRenderer.invoke('sync-trainex-ics', login),
  syncTrainexIcsSaved: () => ipcRenderer.invoke('sync-trainex-ics-saved'),
  onOpenDay: (callback) => listen<string>('open-day', callback),
  onReload: (callback) => listen<void>('reload', callback),
  onRefreshing: (callback) => listen<boolean>('refreshing', callback),
  onSyncStatus: (callback) =>
    listen<{ text: string }>('sync-status', (payload) => callback(payload.text)),
  onSyncResult: (callback) => listen<SyncResultEvent>('sync-result', callback),
  getSyncProblem: () => ipcRenderer.invoke('sync-problem:get'),
  onSyncProblem: (callback) => listen<SyncProblem | null>('sync-problem', callback),
  showLog: () => ipcRenderer.invoke('show-log'),
  showLicenses: () => ipcRenderer.invoke('show-licenses'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setStaySignedIn: (stay) => ipcRenderer.invoke('stay-signed-in:set', stay),
  signOut: () => ipcRenderer.invoke('sign-out'),
  setAutoRefresh: (enabled) => ipcRenderer.invoke('auto-refresh:set', enabled),
  getUpdate: () => ipcRenderer.invoke('update:get'),
  onUpdate: (callback) => listen<UpdateState>('update', callback),
  checkForUpdate: () => ipcRenderer.invoke('update:check'),
  loadUpdate: () => ipcRenderer.invoke('update:load'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  removeOldVersion: () => ipcRenderer.invoke('update:remove-old'),
  exportFile: (file) => ipcRenderer.invoke('export-file', file)
}

contextBridge.exposeInMainWorld('api', api)
