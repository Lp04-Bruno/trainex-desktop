import type { Lesson } from './plan/lessons'
import type { Preferences, Subjects } from './settings'

export type SyncLogin = { username: string; password: string }
export type SignIn = SyncLogin & { stay: boolean }

export type FailureReason = 'network' | 'unavailable' | 'login' | 'unexpected'
export type Failure = {
  ok: false
  error: string
  hint?: string
  reason?: FailureReason
  tooSoon?: boolean
}
export type SyncProblem = { reason: FailureReason; error: string }
export type SyncState = { busy: boolean; problem: SyncProblem | null }

export type Calendar = {
  id: string
  name: string
  importedAt: number
  hidden: boolean
  count: number
  doubles: number
}
export type HiddenCalendar = Pick<Calendar, 'id' | 'hidden'>

/** Lessons without a calendar are from TraiNex. No plan from there is saved while savedAt is null. */
export type Schedule = {
  savedAt: number | null
  unreadable: boolean
  subjects: Subjects
  lessons: Lesson[]
  calendars: Calendar[]
}
export type SyncOutcome = { ok: true; schedule: Schedule } | Failure
export type ImportOutcome =
  | { ok: true; id: string; schedule: Schedule }
  | { ok: false; canceled: true }
  | { ok: false; canceled: false; error: string }

export type Opening = { dayKey: string; fromNotice: boolean }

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

export const CONTACT = 'l.preusker@stud.phwt.de'
export type Link = 'project' | 'report' | 'mail'

export type News = {
  version: string
  day: string
  intro: string
  groups: { title: string; items: string[] }[]
}

export type UpdateState = {
  installed: string
  phase:
    'unknown' | 'checking' | 'latest' | 'available' | 'loading' | 'ready' | 'installing' | 'failed'
  newer?: string
  percent?: number
}

export type ExportFormat = 'json' | 'csv'
export type ExportOutcome = { ok: true; path: string } | { ok: false; canceled: true }

/** Belongs to a subject and not to a lesson, which may be moved or cancelled. */
export type Task = {
  id: string
  subject: string
  text: string
  /** The first day it can be due on. */
  from: string
  createdAt: number
  doneAt: number | null
}
export type NewTask = Pick<Task, 'subject' | 'text' | 'from'>
