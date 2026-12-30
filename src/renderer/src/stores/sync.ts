import { create } from 'zustand'
import type { SyncOutcome, SyncProblem } from '../../../shared/api'
import { planCount, showSchedule } from './schedule'
import { loadSettings } from './settings'
import { showToast } from './toast'

const RELOAD_COOLDOWN_MS = 5 * 60 * 1000

type SyncState = {
  busy: boolean
  progress: string
  problem: SyncProblem | null
  lastReloadAt: number | null
}

export const useSync = create<SyncState>(() => ({
  busy: false,
  progress: '',
  problem: null,
  lastReloadAt: null
}))

export async function signIn(login: {
  username: string
  password: string
  stay: boolean
}): Promise<string | null> {
  if (!login.username || !login.password) return 'Bitte gib Benutzername und Passwort ein.'

  return run('Anmeldung fehlgeschlagen.', async () => {
    const res = await window.api.signIn(login)
    if (!res.ok) return res

    await loadSettings()
    showSchedule(res.schedule)
    showToast('success', `Stundenplan geladen: ${planCount()}.`)
    return res
  })
}

export async function reload(): Promise<void> {
  const now = Date.now()
  const { busy, lastReloadAt } = useSync.getState()
  if (busy) return
  const waitMs = lastReloadAt === null ? 0 : lastReloadAt + RELOAD_COOLDOWN_MS - now
  if (waitMs > 0) {
    const minutes = Math.ceil(waitMs / 60_000)
    const wait = minutes === 1 ? 'eine Minute' : `${minutes} Minuten`
    return showToast(
      'info',
      `Der Stundenplan wurde gerade erst aktualisiert. Bitte warte noch ${wait}.`
    )
  }

  const error = await run('Aktualisierung fehlgeschlagen.', async () => {
    const res = await window.api.refresh()
    if (!res.ok) return res

    showSchedule(res.schedule)
    useSync.setState({ lastReloadAt: now })
    showToast('success', 'Stundenplan aktualisiert.')
    return res
  })
  if (error) showToast('error', error)
}

async function run(failure: string, work: () => Promise<SyncOutcome>): Promise<string | null> {
  useSync.setState({ busy: true })
  try {
    const res = await work()
    return res.ok ? null : res.error
  } catch (e) {
    console.error(e)
    return failure
  } finally {
    useSync.setState({ busy: false })
  }
}
