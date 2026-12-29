import { create } from 'zustand'
import type { SettingsView, Theme } from '../../../shared/api'
import { showToast } from './toast'

type Saved = Pick<SettingsView, 'username' | 'hasSavedPassword' | 'autoRefreshEnabled'>

type SettingsState = {
  /** What is stored, null until it is loaded */
  saved: Saved | null
  canEncrypt: boolean
  troubleshooting: boolean
  theme: Theme
  animations: boolean
  notifyChanges: boolean
  // The form. It is only stored with saveSettings().
  username: string
  password: string
  /** The dots of a saved password were replaced by typing */
  passwordEdited: boolean
  savePassword: boolean
  autoRefreshEnabled: boolean
  /** The login that last worked, only that one may be saved */
  verifiedLogin: { username: string; password: string } | null
}

export const useSettings = create<SettingsState>(() => ({
  saved: null,
  canEncrypt: false,
  troubleshooting: false,
  theme: 'system',
  animations: true,
  notifyChanges: true,
  username: '',
  password: '',
  passwordEdited: false,
  savePassword: false,
  autoRefreshEnabled: false,
  verifiedLogin: null
}))

export const hasSavedPassword = (s: SettingsState): boolean => s.saved?.hasSavedPassword ?? false

export const isLoginVerified = (s: SettingsState): boolean =>
  s.verifiedLogin !== null &&
  s.verifiedLogin.username === s.username &&
  s.verifiedLogin.password === s.password

export const isDirty = (s: SettingsState): boolean =>
  s.saved !== null &&
  (s.username !== s.saved.username ||
    s.savePassword !== s.saved.hasSavedPassword ||
    s.autoRefreshEnabled !== s.saved.autoRefreshEnabled ||
    s.password.length > 0)

function takeOver(view: SettingsView): void {
  const { username, hasSavedPassword: savePassword, autoRefreshEnabled, canEncrypt } = view
  useSettings.setState({
    saved: { username, hasSavedPassword: savePassword, autoRefreshEnabled },
    canEncrypt,
    savePassword,
    autoRefreshEnabled
  })
}

export async function loadSettings(): Promise<void> {
  try {
    const view = await window.api.getSettings()
    takeOver(view)
    const { troubleshooting, theme, animations, notifyChanges } = view
    useSettings.setState({ troubleshooting, theme, animations, notifyChanges })
    if (view.username) useSettings.setState({ username: view.username })
  } catch {
    /* the form starts empty */
  }

  // Up to 0.1.4 the name was kept here, now it is part of the settings
  try {
    const name = window.localStorage.getItem('trainex.sync.username')
    window.localStorage.removeItem('trainex.sync.username')
    if (name && !useSettings.getState().saved?.username) useSettings.setState({ username: name })
  } catch {
    /* ignore */
  }
}

// Another login is neither saved nor refreshed on its own before it has worked once
const unverified = { savePassword: false, autoRefreshEnabled: false, verifiedLogin: null }

export const editUsername = (username: string): void =>
  useSettings.setState({ username, passwordEdited: false, ...unverified })

export const editPassword = (password: string): void =>
  useSettings.setState({ password, passwordEdited: true, ...unverified })

/** Remembers a login that was just accepted by TraiNex. */
export const markVerified = (username: string, password: string): void =>
  useSettings.setState((s) => ({
    verifiedLogin: { username, password },
    saved: s.saved && !s.saved.hasSavedPassword ? { ...s.saved, username } : s.saved
  }))

export async function saveSettings(): Promise<void> {
  const s = useSettings.getState()
  const refuse = (message: string): void => showToast('error', message)

  if (s.savePassword && !s.canEncrypt) {
    return refuse('Verschlüsselung ist auf diesem System nicht verfügbar.')
  }
  if (s.savePassword && !hasSavedPassword(s) && !isLoginVerified(s)) {
    return refuse(
      'Bitte zuerst einmal erfolgreich synchronisieren, bevor du die Login-Daten speicherst.'
    )
  }

  try {
    const res = await window.api.setSettings({
      username: s.username,
      savePassword: s.savePassword,
      password: s.password || undefined,
      autoRefreshEnabled: s.autoRefreshEnabled
    })
    if (!res.ok) return refuse(res.error)

    takeOver(res.settings)
    useSettings.setState({ password: '', passwordEdited: false })
    showToast('success', 'Einstellungen gespeichert.')
  } catch (e) {
    console.error(e)
    refuse('Einstellungen konnten nicht gespeichert werden.')
  }
}

export function discardChanges(): void {
  const { saved } = useSettings.getState()
  if (!saved) return
  useSettings.setState({
    username: saved.username,
    savePassword: saved.hasSavedPassword,
    autoRefreshEnabled: saved.autoRefreshEnabled,
    password: '',
    passwordEdited: false,
    verifiedLogin: null
  })
  showToast('info', 'Änderungen verworfen.')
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

export async function showLog(): Promise<void> {
  if (!(await window.api.showLog())) showToast('info', 'Es gibt noch kein Log.')
}

export async function deleteAllData(): Promise<void> {
  try {
    // The window starts over afterwards
    await window.api.clearAllData()
  } catch (e) {
    console.error(e)
    showToast('error', 'Es konnten nicht alle Daten gelöscht werden.')
  }
}
