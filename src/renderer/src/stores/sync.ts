import { create } from 'zustand'
import type { Failure, SyncOutcome, SyncState } from '../../../shared/api'
import { planCount, showSchedule } from './schedule'
import { loadSettings } from './settings'
import { showToast } from './toast'

export const useSync = create<SyncState & { progress: string }>(() => ({
  busy: false,
  progress: '',
  problem: null
}))

let asking = false

export function followSync(): void {
  window.api.on.syncProblem((problem) => useSync.setState({ problem }))
  window.api.on.syncStatus((progress) => useSync.setState({ progress }))
  // What this page has asked for itself ends with the answer
  window.api.on.refreshing((busy) => {
    if (busy || !asking) useSync.setState({ busy })
  })
  window.api.on.schedule((schedule) => {
    if (!asking) showSchedule(schedule)
  })
  window.api.on.reload(() => void reload())
}

export async function signIn(login: {
  username: string
  password: string
  stay: boolean
}): Promise<string | null> {
  if (!login.username || !login.password) return 'Bitte gib Benutzername und Passwort ein.'

  const failure = await run('Anmeldung fehlgeschlagen.', async () => {
    const res = await window.api.signIn(login)
    if (!res.ok) return res

    await loadSettings()
    showSchedule(res.schedule)
    showToast('success', `Stundenplan geladen: ${planCount()}.`)
    return res
  })
  return failure && failure.error
}

export async function reload(): Promise<void> {
  if (useSync.getState().busy) return

  const failure = await run('Aktualisierung fehlgeschlagen.', async () => {
    const res = await window.api.refresh()
    if (!res.ok) return res

    showSchedule(res.schedule)
    showToast('success', 'Stundenplan aktualisiert.')
    return res
  })
  if (failure) showToast(failure.tooSoon ? 'info' : 'error', failure.error)
}

async function run(error: string, work: () => Promise<SyncOutcome>): Promise<Failure | null> {
  if (asking) return null
  asking = true
  try {
    const res = await work()
    return res.ok ? null : res
  } catch (e) {
    console.error(e)
    return { ok: false, error }
  } finally {
    asking = false
    useSync.setState({ busy: false })
  }
}
