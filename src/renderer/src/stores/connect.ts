import { dayKeyFromDate } from '../lib/date'
import { useClock } from './clock'
import { setStatus, showCalendar } from './schedule'
import { loadSettings } from './settings'
import { setSyncDate, today, useSync } from './sync'
import { showToast } from './toast'

/** Loads what is stored and follows the main process and the clock. Returns how to stop that. */
export function connect(): () => void {
  let stopped = false

  void loadSettings()
  void window.api.getSyncProblem().then((problem) => useSync.setState({ problem }))

  // Show the saved schedule right away, without waiting for TraiNex
  const showSaved = async (): Promise<void> => {
    try {
      const saved = await window.api.loadLastIcs()
      if (saved && !stopped) showCalendar(saved.text, 'cache', saved.savedAt)
    } catch (e) {
      console.error(e)
      if (!stopped) setStatus('Gespeicherter Stundenplan konnte nicht gelesen werden.')
    }
  }
  void showSaved()

  const stops = [
    window.api.onSyncProblem((problem) => useSync.setState({ problem })),
    window.api.onSyncStatus((text) => {
      if (useSync.getState().busy) setStatus(text)
    }),
    window.api.onSyncResult((result) => {
      if (!result.ok || result.source !== 'auto') return
      try {
        showCalendar(result.icsText, 'auto')
        useSync.setState({ lastAutoUpdateAt: new Date() })
      } catch (e) {
        console.error(e)
        setStatus('Auto-Update: Fehler beim Parsen. Siehe Konsole.')
      }
    })
  ]

  let day = dayKeyFromDate(new Date())
  const timer = window.setInterval(() => {
    const now = new Date()
    useClock.setState({ nowMs: now.getTime() })
    if (dayKeyFromDate(now) === day) return
    day = dayKeyFromDate(now)
    setSyncDate(today())
    showToast('info', 'Datum wurde auf heute aktualisiert.')
  }, 60_000)

  return () => {
    stopped = true
    stops.forEach((stop) => stop())
    window.clearInterval(timer)
  }
}
