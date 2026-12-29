import { useClock } from './clock'
import { showCalendars, showPlan } from './schedule'
import { loadSettings } from './settings'
import { followKeys } from './shortcuts'
import { reload, useSync } from './sync'
import { showToast } from './toast'
import { followUpdates, useUpdate } from './update'
import { openDay, openPlanner } from './view'

/** Follows the main process and the clock, and is done when everything stored is loaded. */
export async function connect(): Promise<void> {
  window.api.onSyncProblem((problem) => useSync.setState({ problem }))
  window.api.onRefreshing((busy) => useSync.setState({ busy }))
  window.api.onSyncStatus((progress) => useSync.setState({ progress }))
  window.api.onSyncResult((result) => {
    if (!result.ok || result.source !== 'auto') return
    try {
      showPlan(result)
    } catch (e) {
      console.error(e)
      showToast('error', 'Der neue Stundenplan konnte nicht gelesen werden.')
    }
  })
  window.api.onOpenDay((dayKey) => {
    openPlanner()
    openDay(dayKey)
  })
  window.api.onReload(() => void reload())

  followKeys()
  followUpdates()

  window.setInterval(() => useClock.setState({ nowMs: Date.now() }), 60_000)

  await Promise.all([
    showSaved(),
    window.api.loadCalendars().then(showCalendars),
    loadSettings(),
    window.api.getUpdate().then((update) => useUpdate.setState(update)),
    window.api.getSyncProblem().then((problem) => useSync.setState({ problem }))
  ])
}

/** Shows the saved schedule right away, without waiting for TraiNex. */
async function showSaved(): Promise<void> {
  try {
    const saved = await window.api.loadLastIcs()
    if (saved) showPlan(saved, saved.savedAt)
  } catch (e) {
    console.error(e)
    showToast('error', 'Gespeicherter Stundenplan konnte nicht gelesen werden.')
  }
}
