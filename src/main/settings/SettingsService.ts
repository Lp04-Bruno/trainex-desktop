import { EventEmitter } from 'events'
import type { SettingsView } from '../../shared/api'
import { readPreferences, type SubjectLook } from '../../shared/settings'
import { canEncrypt, type AppSettings, type SettingsStore } from './SettingsStore'

export class SettingsService extends EventEmitter<{ changed: [] }> {
  private settings: AppSettings

  constructor(private readonly store: SettingsStore) {
    super()
    this.settings = store.read()
  }

  get current(): Readonly<AppSettings> {
    return this.settings
  }

  change(changes: Partial<AppSettings>): void {
    this.settings = { ...this.settings, ...changes }
    if (!this.settings.encryptedPasswordBase64) this.settings.keepRunning = false
    this.store.write(this.settings)
    this.emit('changed')
  }

  changeSubject(subject: string, { name, color }: SubjectLook): void {
    const subjects = { ...this.settings.subjects, [subject]: { name, color } }
    if (!name && !color) delete subjects[subject]
    this.change({ subjects })
  }

  reset(): void {
    this.settings = this.store.empty()
    this.store.delete()
    this.emit('changed')
  }

  async view(): Promise<SettingsView> {
    const { current } = this
    return {
      ...readPreferences(current),
      username: current.username,
      hasSavedPassword: Boolean(current.encryptedPasswordBase64),
      canEncrypt: await canEncrypt()
    }
  }
}
