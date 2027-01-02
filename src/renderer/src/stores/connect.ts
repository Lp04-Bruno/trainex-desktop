import { showSchedule, useClock } from './schedule'
import { loadSettings } from './settings'
import { followKeys } from './shortcuts'
import { followSync, useSync } from './sync'
import { loadTasks } from './tasks'
import { showToast } from './toast'
import { followUpdates, useUpdate } from './update'
import { openDay, openPlanner, openSettingsOrUpdate, startWith } from './view'

export async function connect(): Promise<void> {
  followSync()
  window.api.on.openDay((dayKey) => {
    openPlanner()
    openDay(dayKey)
  })

  followKeys()
  followUpdates(openSettingsOrUpdate)

  window.setInterval(() => useClock.setState({ nowMs: Date.now() }), 60_000)

  await Promise.all([
    showSaved(),
    loadSettings(),
    loadTasks(),
    window.api.getUpdate().then((update) => useUpdate.setState(update)),
    window.api.getSyncState().then((state) => useSync.setState(state))
  ])
  startWith(await window.api.getOpening())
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
