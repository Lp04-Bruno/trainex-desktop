// The contract between the window and the main process. Types only: main checks the values at
// runtime (src/main/ipcInput.ts), preload passes them on, the renderer calls window.api.

import type { TrainexEvent } from './trainexEvent'

export type SyncLogin = { username: string; password: string }
/** stay: keep the password for later if TraiNex accepts it */
export type SignIn = SyncLogin & { stay: boolean }
export type SyncSource = 'manual' | 'saved' | 'auto'

/** network: no connection, unavailable: TraiNex is down or slow, login: password rejected */
export type FailureReason = 'network' | 'unavailable' | 'login' | 'unexpected'
export type Failure = { ok: false; error: string; hint?: string; reason?: FailureReason }
/** Why the saved login could not refresh the schedule the last time. */
export type SyncProblem = { reason: FailureReason; error: string }
/**
 * changed: the entries ahead that differ from earlier schedules, see changes.ts
 * earlier: lessons of earlier schedules that this one no longer has, see earlier.ts
 */
export type Schedule = { icsText: string; changed: TrainexEvent[]; earlier: TrainexEvent[] }
export type SyncOutcome = ({ ok: true } & Schedule) | Failure
export type SyncResultEvent = SyncOutcome & { source: SyncSource }

export type SavedSchedule = Schedule & { savedAt: number }

/** name: of the file it was imported from */
export type ImportedCalendar = {
  id: string
  name: string
  importedAt: number
  hidden: boolean
  icsText: string
}
export type HiddenCalendar = Pick<ImportedCalendar, 'id' | 'hidden'>
/** calendars: all of them, id: the new one */
export type ImportOutcome =
  | { ok: true; id: string; calendars: ImportedCalendar[] }
  | { ok: false; canceled: true }
  | { ok: false; canceled: false; error: string }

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
  notifyChanges: boolean
  keepRunning: boolean
}

/**
 * installed: the version that runs, newer: the one that can be installed, percent: loaded of it
 * failed: looking for a newer version, or loading it if there is one
 */
export type UpdateState = {
  installed: string
  phase: 'unknown' | 'checking' | 'latest' | 'available' | 'loading' | 'ready' | 'failed'
  newer?: string
  percent?: number
}

export type ExportFile = { format: 'json' | 'csv'; suggestedName: string; content: string }
export type ExportOutcome = { ok: true; path: string } | { ok: false; canceled: true }

export type TrainexApi = {
  /** Shows the window, which stays hidden until there is something to see. */
  pageDrawn: () => Promise<void>
  loadLastIcs: () => Promise<SavedSchedule | null>
  /** Asks for a file and keeps it as a calendar of its own. */
  importCalendar: () => Promise<ImportOutcome>
  loadCalendars: () => Promise<ImportedCalendar[]>
  /** Both answer with the calendars there are afterwards. */
  hideCalendar: (choice: HiddenCalendar) => Promise<ImportedCalendar[]>
  removeCalendar: (id: string) => Promise<ImportedCalendar[]>
  /** Removes the saved schedule, the log and other traces of past syncs. */
  clearCache: () => Promise<boolean>
  /** Asks first, then also removes the login and all settings. False if cancelled. */
  clearAllData: () => Promise<boolean>
  /** While on, the last schedule from TraiNex is also kept next to the log. */
  setTroubleshooting: (enabled: boolean) => Promise<void>
  setTheme: (theme: Theme) => Promise<void>
  setAnimations: (enabled: boolean) => Promise<void>
  /** Whether Windows tells about changes of the next days. */
  setNotifyChanges: (enabled: boolean) => Promise<void>
  /** Whether the app goes on in the notification area when the window is closed. */
  setKeepRunning: (enabled: boolean) => Promise<void>
  /** Asks whether to do so. True if the user wants it, it is then already set. */
  askToKeepRunning: () => Promise<boolean>
  syncTrainexIcs: (login: SignIn) => Promise<SyncOutcome>
  syncTrainexIcsSaved: () => Promise<SyncOutcome>
  /** The first changed day after a click on a message, today when the closed window opens again. */
  onOpenDay: (callback: (dayKey: string) => void) => () => void
  /** The user wants to refresh from the notification area. */
  onReload: (callback: () => void) => () => void
  /** An automatic refresh begins or ends. */
  onRefreshing: (callback: (running: boolean) => void) => () => void
  onSyncStatus: (callback: (text: string) => void) => () => void
  onSyncResult: (callback: (result: SyncResultEvent) => void) => () => void
  getSyncProblem: () => Promise<SyncProblem | null>
  onSyncProblem: (callback: (problem: SyncProblem | null) => void) => () => void
  /** Shows the sync log in the file manager. False if there is none yet. */
  showLog: () => Promise<boolean>
  getSettings: () => Promise<SettingsView>
  /** Keeps the password of the last login that worked, or forgets it again. */
  setStaySignedIn: (stay: boolean) => Promise<void>
  /** Forgets the saved password, the schedule stays. */
  signOut: () => Promise<void>
  /** Only while a password is saved. */
  setAutoRefresh: (enabled: boolean) => Promise<void>
  getUpdate: () => Promise<UpdateState>
  onUpdate: (callback: (state: UpdateState) => void) => () => void
  checkForUpdate: () => Promise<void>
  loadUpdate: () => Promise<void>
  /** Ends the app and starts the new version. */
  installUpdate: () => Promise<void>
  exportFile: (file: ExportFile) => Promise<ExportOutcome>
}
