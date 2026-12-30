import { app, safeStorage } from 'electron'
import { join } from 'path'
import fs from 'fs'
import type { SettingsView, Theme } from '../shared/api'
import { deleteFile, replaceFile } from './files'
import { themeSchema } from './ipcInput'
import { windowPlaceSchema, type WindowPlace } from './windowPlace'

export type AppSettings = {
  version: 1
  username: string
  encryptedPasswordBase64?: string
  troubleshooting?: boolean
  loginRejected?: boolean
  theme?: Theme
  animations?: boolean
  notifyChanges?: boolean
  keepRunning?: boolean
  window?: WindowPlace
  lastVersion: string
}

export const emptySettings = (): AppSettings => ({
  version: 1,
  username: '',
  lastVersion: app.getVersion()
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

/** Versions up to 1.0.1 did not save their number, but each of them left other settings behind. */
function guessVersion(saved: { autoRefreshEnabled?: boolean; window?: WindowPlace }): string {
  if (saved.autoRefreshEnabled === undefined) return '1.0.1'
  return saved.window ? '1.0.0' : '0.1.4'
}

export function loadSettings(): AppSettings {
  try {
    const p = settingsPath()
    if (!fs.existsSync(p)) {
      return emptySettings()
    }
    const raw = fs.readFileSync(p, 'utf-8')
    const parsed = JSON.parse(raw) as Partial<AppSettings> & { autoRefreshEnabled?: boolean }

    return {
      version: 1,
      username: typeof parsed.username === 'string' ? parsed.username : '',
      encryptedPasswordBase64:
        typeof parsed.encryptedPasswordBase64 === 'string'
          ? parsed.encryptedPasswordBase64
          : undefined,
      troubleshooting: Boolean(parsed.troubleshooting),
      loginRejected: Boolean(parsed.loginRejected),
      theme: themeSchema.safeParse(parsed.theme).data,
      animations: parsed.animations !== false,
      notifyChanges: parsed.notifyChanges !== false,
      keepRunning: Boolean(parsed.keepRunning),
      window: windowPlaceSchema.safeParse(parsed.window).data,
      lastVersion:
        typeof parsed.lastVersion === 'string' ? parsed.lastVersion : guessVersion(parsed)
    }
  } catch {
    return emptySettings()
  }
}

export function saveSettings(next: AppSettings): void {
  replaceFile(settingsPath(), JSON.stringify(next, null, 2))
}

export function deleteSettings(): void {
  deleteFile(settingsPath())
}

export async function toPublicSettings(settings: AppSettings): Promise<SettingsView> {
  return {
    username: settings.username,
    hasSavedPassword: Boolean(settings.encryptedPasswordBase64),
    canEncrypt: await canUseEncryption(),
    troubleshooting: Boolean(settings.troubleshooting),
    theme: settings.theme ?? 'system',
    animations: settings.animations ?? true,
    notifyChanges: settings.notifyChanges ?? true,
    keepRunning: Boolean(settings.keepRunning)
  }
}

export async function encryptPassword(password: string): Promise<string> {
  const buf = await safeStorage.encryptStringAsync(password)
  return buf.toString('base64')
}

export async function decryptStoredPassword(base64: string): Promise<string> {
  const buf = Buffer.from(base64, 'base64')
  const { result } = await safeStorage.decryptStringAsync(buf)
  return result
}
