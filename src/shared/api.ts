// The contract between the window and the main process. Types only: main checks the values at
// runtime (src/main/ipcInput.ts), preload passes them on, the renderer calls window.api.

export type SyncDate = { day: number; month: number; year: number }
export type SyncLogin = SyncDate & { username: string; password: string }
export type SyncSource = 'manual' | 'saved' | 'auto'

/** network: no connection, unavailable: TraiNex is down or slow, login: password rejected */
export type FailureReason = 'network' | 'unavailable' | 'login' | 'unexpected'
export type Failure = { ok: false; error: string; hint?: string; reason?: FailureReason }
/** Why the saved login could not refresh the schedule the last time. */
export type SyncProblem = { reason: FailureReason; error: string }
export type SyncOutcome = { ok: true; icsText: string } | Failure
export type SyncResultEvent = SyncOutcome & { source: SyncSource }

export type SavedSchedule = { text: string; savedAt: number }

/** 'system' follows the Windows setting */
export type Theme = 'system' | 'light' | 'dark'

export type SettingsView = {
  username: string
  hasSavedPassword: boolean
  autoRefreshEnabled: boolean
  canEncrypt: boolean
  troubleshooting: boolean
  theme: Theme
  animations: boolean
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
  /** Shows the window, which stays hidden until there is something to see. */
  pageDrawn: () => Promise<void>
  openIcsFile: () => Promise<string | null>
  loadLastIcs: () => Promise<SavedSchedule | null>
  /** Removes the saved schedule, the log and other traces of past syncs. */
  clearCache: () => Promise<boolean>
  /** Asks first, then also removes the login and all settings. False if cancelled. */
  clearAllData: () => Promise<boolean>
  /** While on, the last schedule from TraiNex is also kept next to the log. */
  setTroubleshooting: (enabled: boolean) => Promise<void>
  setTheme: (theme: Theme) => Promise<void>
  setAnimations: (enabled: boolean) => Promise<void>
  syncTrainexIcs: (login: SyncLogin) => Promise<SyncOutcome>
  syncTrainexIcsSaved: (date: SyncDate) => Promise<SyncOutcome>
  /** An automatic refresh begins or ends. */
  onRefreshing: (callback: (running: boolean) => void) => () => void
  onSyncStatus: (callback: (text: string) => void) => () => void
  onSyncResult: (callback: (result: SyncResultEvent) => void) => () => void
  getSyncProblem: () => Promise<SyncProblem | null>
  onSyncProblem: (callback: (problem: SyncProblem | null) => void) => () => void
  /** Shows the sync log in the file manager. False if there is none yet. */
  showLog: () => Promise<boolean>
  getSettings: () => Promise<SettingsView>
  setSettings: (input: SettingsInput) => Promise<SettingsOutcome>
  exportFile: (file: ExportFile) => Promise<ExportOutcome>
}
