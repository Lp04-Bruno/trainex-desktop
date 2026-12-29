import { dayKeyFromDate } from '../../../shared/date'
import { useClock } from './clock'
import { showCalendar } from './schedule'
import { loadSettings } from './settings'
import { followKeys } from './shortcuts'
import { setSyncDate, today, useSync } from './sync'
import { showToast } from './toast'
import { openDay, openPlanner } from './view'

/** Follows the main process and the clock, and is done when everything stored is loaded. */
export async function connect(): Promise<void> {
  window.api.onSyncProblem((problem) => useSync.setState({ problem }))
  window.api.onRefreshing((busy) => useSync.setState({ busy }))
  window.api.onSyncStatus((progress) => useSync.setState({ progress }))
  window.api.onSyncResult((result) => {
    if (!result.ok || result.source !== 'auto') return
    try {
      showCalendar(result.icsText, 'auto', result.changed)
      useSync.setState({ lastAutoUpdateAt: new Date() })
    } catch (e) {
      console.error(e)
      showToast('error', 'Der neue Stundenplan konnte nicht gelesen werden.')
    }
  })
  window.api.onOpenDay((dayKey) => {
    openPlanner()
    openDay(dayKey)
  })

  followKeys()

  let day = dayKeyFromDate(new Date())
  window.setInterval(() => {
    const now = new Date()
    useClock.setState({ nowMs: now.getTime() })
    if (dayKeyFromDate(now) === day) return
    day = dayKeyFromDate(now)
    setSyncDate(today())
    showToast('info', 'Datum wurde auf heute aktualisiert.')
  }, 60_000)

  await Promise.all([
    showSaved(),
    loadSettings(),
    window.api.getSyncProblem().then((problem) => useSync.setState({ problem }))
  ])
}

/** Shows the saved schedule right away, without waiting for TraiNex. */
async function showSaved(): Promise<void> {
  try {
    const saved = await window.api.loadLastIcs()
    if (saved) showCalendar(saved.text, 'cache', saved.changed, saved.savedAt)
  } catch (e) {
    console.error(e)
    showToast('error', 'Gespeicherter Stundenplan konnte nicht gelesen werden.')
  }
}
