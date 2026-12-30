import type { TrainexEvent } from './plan/trainexEvent'
import type { Preferences } from './settings'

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

export type SettingsView = Preferences & {
  username: string
  hasSavedPassword: boolean
  canEncrypt: boolean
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
  percent?: number
}

export type ExportFile = { format: 'json' | 'csv'; suggestedName: string; content: string }
export type ExportOutcome = { ok: true; path: string } | { ok: false; canceled: true }
