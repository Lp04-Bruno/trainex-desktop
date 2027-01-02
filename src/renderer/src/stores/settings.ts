import { create } from 'zustand'
import type { Link, SettingsView } from '../../../shared/api'
import { readPreferences, type Preferences } from '../../../shared/settings'
import { showToast } from './toast'

export const useSettings = create<SettingsView>(() => ({
  ...readPreferences(),
  username: '',
  hasSavedPassword: false,
  canEncrypt: false
}))

export const isSignedIn = (s: SettingsView): boolean => s.hasSavedPassword

export async function loadSettings(): Promise<void> {
  try {
    useSettings.setState(await window.api.getSettings())
  } catch {
    /* the defaults stay */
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

export async function changeSettings(changes: Partial<Preferences>): Promise<void> {
  useSettings.setState(changes)
  await window.api.changeSettings(changes)
}

export type NoticeName = 'notifyTomorrow' | 'notifyLessons' | 'notifyChanges'

export async function switchNotice(name: NoticeName, on: boolean): Promise<void> {
  await changeSettings({ [name]: on })
  const { hasSavedPassword, keepRunning } = useSettings.getState()
  if (!on || !hasSavedPassword || keepRunning) return
  if (await window.api.askToKeepRunning()) useSettings.setState({ keepRunning: true })
}

export function openLink(link: Link): void {
  window.api.openLink(link).catch((e) => {
    console.error(e)
    showToast('error', 'Der Link konnte nicht geöffnet werden.')
  })
}

export async function showLog(): Promise<void> {
  if (!(await window.api.showLog())) showToast('info', 'Es ist noch kein Log vorhanden.')
}

export async function deleteAllData(): Promise<void> {
  try {
    await window.api.deleteAllData()
  } catch (e) {
    console.error(e)
    showToast('error', 'Es konnten nicht alle Daten gelöscht werden.')
  }
}
