import { useClock } from './clock'
import { showCalendars, showPlan } from './schedule'
import { loadSettings } from './settings'
import { followKeys } from './shortcuts'
import { reload, useSync } from './sync'
import { showToast } from './toast'
import { followUpdates, useUpdate } from './update'
import { openDay, openPlanner } from './view'

export async function connect(): Promise<void> {
  window.api.on.syncProblem((problem) => useSync.setState({ problem }))
  window.api.on.refreshing((busy) => useSync.setState({ busy }))
  window.api.on.syncStatus((progress) => useSync.setState({ progress }))
  window.api.on.syncResult((result) => {
    if (!result.ok || result.source !== 'auto') return
    try {
      showPlan(result)
    } catch (e) {
      console.error(e)
      showToast('error', 'Der neue Stundenplan konnte nicht gelesen werden.')
    }
  })
  window.api.on.openDay((dayKey) => {
    openPlanner()
    openDay(dayKey)
  })
  window.api.on.reload(() => void reload())

  followKeys()
  followUpdates()

  window.setInterval(() => useClock.setState({ nowMs: Date.now() }), 60_000)

  await Promise.all([
    showSaved(),
    window.api.getCalendars().then(showCalendars),
    loadSettings(),
    window.api.getUpdate().then((update) => useUpdate.setState(update)),
    window.api.getSyncProblem().then((problem) => useSync.setState({ problem }))
  ])
}

async function showSaved(): Promise<void> {
  try {
    const saved = await window.api.getPlan()
    if (saved) showPlan(saved, saved.savedAt)
  } catch (e) {
    console.error(e)
    showToast('error', 'Der gespeicherte Stundenplan konnte nicht gelesen werden.')
  }
}
