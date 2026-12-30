import fs from 'fs'
import { join } from 'path'
import type { Theme } from '../../shared/api'
import { deleteFile, replaceFile } from '../files'
import { themeSchema } from '../ipcInput'
import { windowPlaceSchema, type WindowPlace } from '../window/windowPlace'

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

/** Versions up to 1.0.1 did not save their number, but each of them left other settings behind. */
const guessVersion = (saved: { autoRefreshEnabled?: boolean }): string =>
  saved.autoRefreshEnabled === undefined ? '1.0.1' : '1.0.0'

export class SettingsStore {
  private readonly path: string

  constructor(
    dir: string,
    private readonly appVersion: string
  ) {
    this.path = join(dir, 'settings.json')
  }

  empty(): AppSettings {
    return { version: 1, username: '', lastVersion: this.appVersion }
  }

  read(): AppSettings {
    try {
      if (!fs.existsSync(this.path)) return this.empty()
      const parsed = JSON.parse(fs.readFileSync(this.path, 'utf-8')) as Partial<AppSettings> & {
        autoRefreshEnabled?: boolean
      }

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
      return this.empty()
    }
  }

  write(settings: AppSettings): void {
    replaceFile(this.path, JSON.stringify(settings, null, 2))
  }

  delete(): void {
    deleteFile(this.path)
  }
}
