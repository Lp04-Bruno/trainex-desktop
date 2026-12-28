// The contract between the window and the main process. Types only: main checks the values at
// runtime (src/main/ipcInput.ts), preload passes them on, the renderer calls window.api.

export type SyncDate = { day: number; month: number; year: number }
export type SyncLogin = SyncDate & { username: string; password: string }
export type SyncSource = 'manual' | 'saved' | 'auto'

export type Failure = { ok: false; error: string; hint?: string }
export type SyncOutcome = { ok: true; icsText: string } | Failure
export type SyncResultEvent = SyncOutcome & { source: SyncSource }

export type SavedSchedule = { text: string; savedAt: number }

export type SettingsView = {
  username: string
  hasSavedPassword: boolean
  autoRefreshEnabled: boolean
  canEncrypt: boolean
}
export type SettingsInput = {
  username: string
  savePassword: boolean
  password?: string
  autoRefreshEnabled: boolean
}
export type SettingsOutcome = { ok: true; settings: SettingsView } | Failure

export type ExportFile = { format: 'json' | 'csv'; suggestedName: string; content: string }
export type ExportOutcome = { ok: true; path: string } | { ok: false; canceled: true }

export type TrainexApi = {
  openIcsFile: () => Promise<string | null>
  loadLastIcs: () => Promise<SavedSchedule | null>
  clearCache: () => Promise<boolean>
  syncTrainexIcs: (login: SyncLogin) => Promise<SyncOutcome>
  syncTrainexIcsSaved: (date: SyncDate) => Promise<SyncOutcome>
  onSyncStatus: (callback: (text: string) => void) => () => void
  onSyncResult: (callback: (result: SyncResultEvent) => void) => () => void
  getSettings: () => Promise<SettingsView>
  setSettings: (input: SettingsInput) => Promise<SettingsOutcome>
  exportFile: (file: ExportFile) => Promise<ExportOutcome>
}
