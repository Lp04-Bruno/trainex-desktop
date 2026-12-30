import { EventEmitter } from 'events'
import type { SettingsView } from '../../shared/api'
import { readPreferences } from '../../shared/settings'
import { canEncrypt } from './encryption'
import type { AppSettings, SettingsStore } from './SettingsStore'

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
