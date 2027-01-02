import fs from 'fs'
import { join } from 'path'
import { z } from 'zod'
import { readPreferences, type Preferences, type Subjects } from '../../shared/settings'
import { deleteFile, replaceFile } from '../files'
import { windowPlaceSchema, type WindowPlace } from '../window/windowPlace'
import { safeStorage } from 'electron'

export type AppSettings = Preferences & {
  version: 1
  username: string
  encryptedPasswordBase64?: string
  loginRejected?: boolean
  window?: WindowPlace
  subjects: Subjects
  lastVersion: string
}

export const subjectLook = {
  name: z.string().min(1).max(60).optional(),
  color: z.int().min(1).max(8).optional()
}
const subjectsSchema = z.record(z.string(), z.object(subjectLook))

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
    return {
      ...readPreferences(),
      version: 1,
      username: '',
      subjects: {},
      lastVersion: this.appVersion
    }
  }

  read(): AppSettings {
    try {
      if (!fs.existsSync(this.path)) return this.empty()
      const parsed = JSON.parse(fs.readFileSync(this.path, 'utf-8')) as Partial<AppSettings> & {
        autoRefreshEnabled?: boolean
      }

      return {
        ...readPreferences(parsed),
        version: 1,
        username: typeof parsed.username === 'string' ? parsed.username : '',
        encryptedPasswordBase64:
          typeof parsed.encryptedPasswordBase64 === 'string'
            ? parsed.encryptedPasswordBase64
            : undefined,
        loginRejected: Boolean(parsed.loginRejected),
        window: windowPlaceSchema.safeParse(parsed.window).data,
        subjects: subjectsSchema.safeParse(parsed.subjects).data ?? {},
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

export async function canEncrypt(): Promise<boolean> {
  try {
    return await safeStorage.isAsyncEncryptionAvailable()
  } catch {
    return false
  }
}

export async function encrypt(text: string): Promise<string> {
  return (await safeStorage.encryptStringAsync(text)).toString('base64')
}

export async function decrypt(base64: string): Promise<string> {
  return (await safeStorage.decryptStringAsync(Buffer.from(base64, 'base64'))).result
}
