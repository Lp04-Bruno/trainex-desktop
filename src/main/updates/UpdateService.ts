import { EventEmitter } from 'events'
import type { AppUpdater } from 'electron-updater'
import type { News, UpdateState } from '../../shared/api'
import type { SettingsService } from '../settings/SettingsService'
import type { SyncLog } from '../SyncLog'
import { newsBetween } from './news'

const CHECK_EVERY_MS = 12 * 60 * 60 * 1000

export class UpdateService extends EventEmitter<{ changed: [state: UpdateState] }> {
  private current: UpdateState
  private updater: Promise<AppUpdater> | null = null

  constructor(
    private readonly installed: string,
    private readonly changelog: string,
    private readonly settings: SettingsService,
    private readonly log: SyncLog
  ) {
    super()
    this.current = { installed, phase: 'unknown' }
  }

  get state(): UpdateState {
    return this.current
  }

  startChecking(): void {
    void this.check(false)
    setInterval(() => void this.check(false), CHECK_EVERY_MS)
  }

  async check(byUser: boolean): Promise<void> {
    if (this.isTaken()) return
    if (byUser) this.setState({ phase: 'checking' })
    try {
      const found = await (await this.getUpdater()).checkForUpdates()
      if (this.isTaken()) return
      if (found?.isUpdateAvailable) {
        this.setState({ phase: 'available', newer: found.updateInfo.version })
      } else {
        this.setState({ phase: 'latest' })
      }
    } catch (e) {
      this.logFailure('check', e)
      if (byUser && !this.isTaken()) this.setState({ phase: 'failed' })
    }
  }

  async load(): Promise<void> {
    const { newer } = this.current
    if (!newer || this.isTaken()) return
    this.setState({ phase: 'loading', newer, percent: 0 })
    try {
      await (await this.getUpdater()).downloadUpdate()
      this.setState({ phase: 'ready', newer })
    } catch (e) {
      this.logFailure('load', e)
      this.setState({ phase: 'failed', newer })
    }
  }

  async install(): Promise<void> {
    if (this.current.phase === 'ready') (await this.getUpdater()).quitAndInstall(true, true)
  }

  /** Answers only once after each update. */
  takeNews(): News[] {
    const { installed } = this
    const { lastVersion } = this.settings.current
    if (lastVersion === installed) return []
    this.settings.change({ lastVersion: installed })
    return newsBetween(this.changelog, lastVersion, installed)
  }

  private isTaken(): boolean {
    return this.current.phase === 'loading' || this.current.phase === 'ready'
  }

  private setState(next: Omit<UpdateState, 'installed'>): void {
    this.current = { installed: this.installed, ...next }
    this.emit('changed', this.current)
  }

  // Loaded late, because it takes longer than the rest of the main process together
  private getUpdater(): Promise<AppUpdater> {
    this.updater ??= import('electron-updater').then(({ default: { autoUpdater } }) => {
      autoUpdater.logger = null
      autoUpdater.autoDownload = false
      // It would otherwise send a number that stays the same for this PC
      autoUpdater.requestHeaders = { 'x-user-staging-id': 'none' }
      autoUpdater.on('download-progress', ({ percent }) => {
        if (this.current.phase !== 'loading') return
        this.setState({ ...this.current, percent: Math.floor(percent) })
      })
      // Every failure also ends the call it belongs to, but without a listener it would be thrown again
      autoUpdater.on('error', () => {})
      return autoUpdater
    })
    return this.updater
  }

  /** The code only: the messages are long and can name folders of the user. */
  private logFailure(step: 'check' | 'load', e: unknown): void {
    const { code, name } = e as { code?: string; name?: string }
    this.log.write('update:fail', { step, error: code ?? name })
  }
}
