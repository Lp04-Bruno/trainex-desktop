import { useClock } from './clock'
import { showSchedule } from './schedule'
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
  window.api.on.schedule(showSchedule)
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
    loadSettings(),
    window.api.getUpdate().then((update) => useUpdate.setState(update)),
    window.api.getSyncProblem().then((problem) => useSync.setState({ problem }))
  ])
}

async function showSaved(): Promise<void> {
  try {
    const saved = await window.api.getSchedule()
    showSchedule(saved)
    if (!saved.unreadable) return
  } catch (e) {
    console.error(e)
  }
  showToast('error', 'Der gespeicherte Stundenplan konnte nicht gelesen werden.')
}
