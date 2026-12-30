import { create } from 'zustand'
import type { SettingsView, Theme } from '../../../shared/api'
import { showToast } from './toast'

export const useSettings = create<SettingsView>(() => ({
  username: '',
  hasSavedPassword: false,
  autoRefreshEnabled: false,
  canEncrypt: false,
  troubleshooting: false,
  theme: 'system',
  animations: true,
  notifyChanges: true,
  keepRunning: false
}))

export const isSignedIn = (s: SettingsView): boolean => s.hasSavedPassword

export async function loadSettings(): Promise<void> {
  try {
    useSettings.setState(await window.api.getSettings())
  } catch {
    /* the defaults stay */
  }

  try {
    const name = window.localStorage.getItem('trainex.sync.username')
    window.localStorage.removeItem('trainex.sync.username')
    if (name && !useSettings.getState().username) useSettings.setState({ username: name })
  } catch {
    /* ignore */
  }
}

export async function signOut(): Promise<void> {
  await window.api.signOut()
  await loadSettings()
  showToast('success', 'Abgemeldet. Der Stundenplan bleibt gespeichert.')
}

export async function setStaySignedIn(stay: boolean): Promise<void> {
  await window.api.setStaySignedIn(stay)
  await loadSettings()
}

export async function setAutoRefresh(autoRefreshEnabled: boolean): Promise<void> {
  useSettings.setState({ autoRefreshEnabled })
  await window.api.setAutoRefresh(autoRefreshEnabled)
}

export async function setTroubleshooting(troubleshooting: boolean): Promise<void> {
  useSettings.setState({ troubleshooting })
  await window.api.setTroubleshooting(troubleshooting)
}

export async function setTheme(theme: Theme): Promise<void> {
  useSettings.setState({ theme })
  await window.api.setTheme(theme)
}

export async function setAnimations(animations: boolean): Promise<void> {
  useSettings.setState({ animations })
  await window.api.setAnimations(animations)
}

export async function setNotifyChanges(notifyChanges: boolean): Promise<void> {
  useSettings.setState({ notifyChanges })
  await window.api.setNotifyChanges(notifyChanges)
}

export async function setKeepRunning(keepRunning: boolean): Promise<void> {
  useSettings.setState({ keepRunning })
  await window.api.setKeepRunning(keepRunning)
}

export async function setNotifyChangesAndAsk(notifyChanges: boolean): Promise<void> {
  await setNotifyChanges(notifyChanges)
  const { hasSavedPassword, keepRunning } = useSettings.getState()
  if (!notifyChanges || !hasSavedPassword || keepRunning) return
  if (await window.api.askToKeepRunning()) useSettings.setState({ keepRunning: true })
}

export async function showLog(): Promise<void> {
  if (!(await window.api.showLog())) showToast('info', 'Es ist noch kein Log vorhanden.')
}

export async function deleteAllData(): Promise<void> {
  try {
    await window.api.clearAllData()
  } catch (e) {
    console.error(e)
    showToast('error', 'Es konnten nicht alle Daten gelöscht werden.')
  }
}
