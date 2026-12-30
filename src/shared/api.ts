import type { TrainexEvent } from './trainexEvent'

export type SyncLogin = { username: string; password: string }
export type SignIn = SyncLogin & { stay: boolean }
export type SyncSource = 'manual' | 'saved' | 'auto'

export type FailureReason = 'network' | 'unavailable' | 'login' | 'unexpected'
export type Failure = { ok: false; error: string; hint?: string; reason?: FailureReason }
export type SyncProblem = { reason: FailureReason; error: string }
export type Schedule = { icsText: string; changed: TrainexEvent[]; earlier: TrainexEvent[] }
export type SyncOutcome = ({ ok: true } & Schedule) | Failure
export type SyncResultEvent = SyncOutcome & { source: SyncSource }

export type SavedSchedule = Schedule & { savedAt: number }

export type ImportedCalendar = {
  id: string
  name: string
  importedAt: number
  hidden: boolean
  icsText: string
}
export type HiddenCalendar = Pick<ImportedCalendar, 'id' | 'hidden'>
export type ImportOutcome =
  | { ok: true; id: string; calendars: ImportedCalendar[] }
  | { ok: false; canceled: true }
  | { ok: false; canceled: false; error: string }

export type Theme = 'system' | 'light' | 'dark'

export type SettingsView = {
  username: string
  hasSavedPassword: boolean
  canEncrypt: boolean
  troubleshooting: boolean
  theme: Theme
  animations: boolean
  notifyChanges: boolean
  keepRunning: boolean
}

export type License = {
  name: string
  version: string
  license: string
  url: string
  text: string
}

export type News = {
  version: string
  day: string
  intro: string
  groups: { title: string; items: string[] }[]
}

export type UpdateState = {
  installed: string
  phase: 'unknown' | 'checking' | 'latest' | 'available' | 'loading' | 'ready' | 'failed'
  newer?: string
  old?: string
  percent?: number
}

export type ExportFile = { format: 'json' | 'csv'; suggestedName: string; content: string }
export type ExportOutcome = { ok: true; path: string } | { ok: false; canceled: true }

export type TrainexApi = {
  pageDrawn: () => Promise<void>
  loadLastIcs: () => Promise<SavedSchedule | null>
  importCalendar: () => Promise<ImportOutcome>
  loadCalendars: () => Promise<ImportedCalendar[]>
  hideCalendar: (choice: HiddenCalendar) => Promise<ImportedCalendar[]>
  removeCalendar: (id: string) => Promise<ImportedCalendar[]>
  clearCache: () => Promise<boolean>
  clearAllData: () => Promise<boolean>
  setTroubleshooting: (enabled: boolean) => Promise<void>
  setTheme: (theme: Theme) => Promise<void>
  setAnimations: (enabled: boolean) => Promise<void>
  setNotifyChanges: (enabled: boolean) => Promise<void>
  setKeepRunning: (enabled: boolean) => Promise<void>
  askToKeepRunning: () => Promise<boolean>
  syncTrainexIcs: (login: SignIn) => Promise<SyncOutcome>
  syncTrainexIcsSaved: () => Promise<SyncOutcome>
  onOpenDay: (callback: (dayKey: string) => void) => () => void
  onReload: (callback: () => void) => () => void
  onRefreshing: (callback: (running: boolean) => void) => () => void
  onSyncStatus: (callback: (text: string) => void) => () => void
  onSyncResult: (callback: (result: SyncResultEvent) => void) => () => void
  getSyncProblem: () => Promise<SyncProblem | null>
  onSyncProblem: (callback: (problem: SyncProblem | null) => void) => () => void
  showLog: () => Promise<boolean>
  getLicenses: () => Promise<License[]>
  getNews: () => Promise<News[]>
  getSettings: () => Promise<SettingsView>
  setStaySignedIn: (stay: boolean) => Promise<void>
  signOut: () => Promise<void>
  getUpdate: () => Promise<UpdateState>
  onUpdate: (callback: (state: UpdateState) => void) => () => void
  checkForUpdate: () => Promise<void>
  loadUpdate: () => Promise<void>
  installUpdate: () => Promise<void>
  removeOldVersion: () => Promise<void>
  exportFile: (file: ExportFile) => Promise<ExportOutcome>
}
