import { create } from 'zustand'
import type { SyncDate, SyncOutcome, SyncProblem } from '../../../shared/api'
import { showCalendar, shownCount } from './schedule'
import { loadSettings } from './settings'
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
  lastReloadAt: null
}))

export const setSyncDate = (change: Partial<SyncDate>): void =>
  useSync.setState((s) => ({ date: { ...s.date, ...change } }))

/**
 * Logs in and loads the schedule. The password is only kept if the user wants to stay logged in and
 * TraiNex has accepted it. True if it worked.
 */
export async function signIn(login: {
  username: string
  password: string
  stay: boolean
}): Promise<boolean> {
  const { busy, date } = useSync.getState()
  if (busy) return false
  if (!login.username || !login.password) {
    showToast('error', 'Bitte Benutzername und Passwort eingeben.')
    return false
  }

  return run('Anmeldung fehlgeschlagen.', async () => {
    const res = await window.api.syncTrainexIcs({ ...login, ...date })
    if (!res.ok) return res

    await loadSettings()
    showCalendar(res.icsText, 'sync', res.changed)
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

async function run(failure: string, work: () => Promise<SyncOutcome>): Promise<boolean> {
  useSync.setState({ busy: true })
  try {
    const res = await work()
    if (!res.ok) showToast('error', res.error)
    return res.ok
  } catch (e) {
    console.error(e)
    showToast('error', failure)
    return false
  } finally {
    useSync.setState({ busy: false })
  }
}
