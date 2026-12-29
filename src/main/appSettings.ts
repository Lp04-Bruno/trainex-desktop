import { app, safeStorage } from 'electron'
import { join } from 'path'
import fs from 'fs'
import type { SettingsView, Theme } from '../shared/api'
import { themeSchema } from './ipcInput'
import { windowPlaceSchema, type WindowPlace } from './windowPlace'

export type AppSettings = {
  version: 1
  username: string
  encryptedPasswordBase64?: string
  autoRefreshEnabled: boolean
  troubleshooting?: boolean
  /** TraiNex refused the saved password; it is not tried again on its own. */
  loginRejected?: boolean
  theme?: Theme
  /** On unless switched off here. What Windows says about animations does not count. */
  animations?: boolean
  /** On unless switched off here */
  notifyChanges?: boolean
  window?: WindowPlace
}

export const emptySettings = (): AppSettings => ({
  version: 1,
  username: '',
  autoRefreshEnabled: false
})

function settingsPath(): string {
  return join(app.getPath('userData'), 'settings.json')
}

export async function canUseEncryption(): Promise<boolean> {
  try {
    return await safeStorage.isAsyncEncryptionAvailable()
  } catch {
    return false
  }
}

export function loadSettings(): AppSettings {
  try {
    const p = settingsPath()
    if (!fs.existsSync(p)) {
      return emptySettings()
    }
    const raw = fs.readFileSync(p, 'utf-8')
    const parsed = JSON.parse(raw) as Partial<AppSettings>

    return {
      version: 1,
      username: typeof parsed.username === 'string' ? parsed.username : '',
      encryptedPasswordBase64:
        typeof parsed.encryptedPasswordBase64 === 'string'
          ? parsed.encryptedPasswordBase64
          : undefined,
      autoRefreshEnabled: Boolean(parsed.autoRefreshEnabled),
      troubleshooting: Boolean(parsed.troubleshooting),
      loginRejected: Boolean(parsed.loginRejected),
      theme: themeSchema.safeParse(parsed.theme).data,
      animations: parsed.animations !== false,
      notifyChanges: parsed.notifyChanges !== false,
      window: windowPlaceSchema.safeParse(parsed.window).data
    }
  } catch {
    return emptySettings()
  }
}

export function saveSettings(next: AppSettings): void {
  const p = settingsPath()
  fs.writeFileSync(p, JSON.stringify(next, null, 2), 'utf-8')
}

export function deleteSettings(): void {
  fs.rmSync(settingsPath(), { force: true })
}

export async function toPublicSettings(settings: AppSettings): Promise<SettingsView> {
  return {
    username: settings.username,
    hasSavedPassword: Boolean(settings.encryptedPasswordBase64),
    autoRefreshEnabled: settings.autoRefreshEnabled,
    canEncrypt: await canUseEncryption(),
    troubleshooting: Boolean(settings.troubleshooting),
    theme: settings.theme ?? 'system',
    animations: settings.animations ?? true,
    notifyChanges: settings.notifyChanges ?? true
  }
}

export function setUsername(settings: AppSettings, username: string): AppSettings {
  return { ...settings, username }
}

export function setAutoRefreshEnabled(settings: AppSettings, enabled: boolean): AppSettings {
  return { ...settings, autoRefreshEnabled: enabled }
}

export function clearSavedPassword(settings: AppSettings): AppSettings {
  return { ...settings, encryptedPasswordBase64: undefined, loginRejected: false }
}

export async function encryptAndStorePassword(password: string): Promise<string> {
  const buf = await safeStorage.encryptStringAsync(password)
  return buf.toString('base64')
}

export async function decryptStoredPassword(base64: string): Promise<string> {
  const buf = Buffer.from(base64, 'base64')
  const { result } = await safeStorage.decryptStringAsync(buf)
  return result
}
