import { create } from 'zustand'
import type { SyncDate, SyncOutcome, SyncProblem } from '../../../shared/api'
import { showCalendar, shownCount } from './schedule'
import { hasSavedPassword, markVerified, useSettings } from './settings'
import { showToast } from './toast'

const RELOAD_COOLDOWN_MS = 5 * 60 * 1000

type SyncState = {
  /** A sync is running, started here or by itself */
  busy: boolean
  /** What a running sync is doing */
  progress: string
  /** The month to load, chosen in the settings */
  date: SyncDate
  /** Why the saved login could not refresh the schedule the last time */
  problem: SyncProblem | null
  lastReloadAt: number | null
  lastAutoUpdateAt: Date | null
}

export function today(): SyncDate {
  const d = new Date()
  return { day: d.getDate(), month: d.getMonth() + 1, year: d.getFullYear() }
}

export const useSync = create<SyncState>(() => ({
  busy: false,
  progress: '',
  date: today(),
  problem: null,
  lastReloadAt: null,
  lastAutoUpdateAt: null
}))

export const setSyncDate = (change: Partial<SyncDate>): void =>
  useSync.setState((s) => ({ date: { ...s.date, ...change } }))

/** Loads the schedule with what stands in the form, or with the saved password. */
export async function syncNow(): Promise<void> {
  if (useSync.getState().busy) return
  const settings = useSettings.getState()
  const { username, password, saved } = settings
  const refuse = (message: string): void => showToast('error', message)

  if (!username) return refuse('Bitte Login eingeben.')
  const isSavedLogin = saved !== null && username.trim() === saved.username.trim()
  if (!password && hasSavedPassword(settings) && !isSavedLogin) {
    return refuse('Login wurde geändert. Bitte speichern oder Passwort neu eingeben.')
  }
  if (!password && !hasSavedPassword(settings)) return refuse('Bitte Passwort eingeben.')

  const { date } = useSync.getState()
  await run('Sync fehlgeschlagen.', async () => {
    const res = password
      ? await window.api.syncTrainexIcs({ username, password, ...date })
      : await window.api.syncTrainexIcsSaved(date)
    if (!res.ok) return res

    showCalendar(res.icsText, 'sync', res.changed)
    if (password) markVerified(username, password)
    showToast('success', `Stundenplan geladen: ${shownCount()}.`)
    return res
  })
}

/** Loads the schedule again with the saved login, at most every five minutes. */
export async function reload(): Promise<void> {
  const now = Date.now()
  const { busy, lastReloadAt, date } = useSync.getState()
  if (busy) return
  const waitMs = lastReloadAt === null ? 0 : lastReloadAt + RELOAD_COOLDOWN_MS - now
  if (waitMs > 0) {
    const minutes = Math.ceil(waitMs / 60_000)
    return showToast('info', `Gerade erst geladen. Neu laden geht wieder in ${minutes} min.`)
  }

  await run('Aktualisierung fehlgeschlagen.', async () => {
    const res = await window.api.syncTrainexIcsSaved(date)
    if (!res.ok) return res

    showCalendar(res.icsText, 'reload', res.changed)
    useSync.setState({ lastReloadAt: now })
    showToast('success', 'Stundenplan erfolgreich aktualisiert.')
    return res
  })
}

async function run(failure: string, work: () => Promise<SyncOutcome>): Promise<void> {
  useSync.setState({ busy: true })
  try {
    const res = await work()
    if (!res.ok) showToast('error', res.error)
  } catch (e) {
    console.error(e)
    showToast('error', failure)
  } finally {
    useSync.setState({ busy: false })
  }
}
