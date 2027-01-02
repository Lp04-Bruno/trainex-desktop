import { app, Menu, Tray, type MenuItemConstructorOptions, type Rectangle } from 'electron'
import { EventEmitter } from 'events'
import { formatSavedAt } from '../../shared/date'
import type { PlanService } from '../plan/PlanService'
import type { PlanStore } from '../plan/PlanStore'
import type { AccountService } from '../settings/AccountService'
import type { SettingsService } from '../settings/SettingsService'
import { appIcon } from './MainWindow'

export class TrayIcon extends EventEmitter<{
  glance: [icon: Rectangle]
  open: []
  refresh: []
}> {
  private tray: Tray | null = null

  constructor(
    private readonly settings: SettingsService,
    private readonly account: AccountService,
    private readonly plan: PlanService,
    private readonly planStore: PlanStore
  ) {
    super()
    settings.on('changed', () => this.showOrRemove())
  }

  get isShown(): boolean {
    return this.tray !== null
  }

  showOrRemove(): void {
    const wanted = this.settings.current.keepRunning && this.account.hasPassword
    if (wanted === this.isShown) return
    const icon = wanted && appIcon()
    if (icon) this.show(icon)
    else this.remove()
  }

  private show(icon: string): void {
    const tray = new Tray(icon)
    tray.setToolTip('TraiNex Desktop')
    tray.on('click', () => this.emit('glance', tray.getBounds()))
    tray.on('double-click', () => this.emit('open'))
    tray.on('right-click', () => tray.popUpContextMenu(Menu.buildFromTemplate(this.menu())))
    this.tray = tray
  }

  private remove(): void {
    this.tray?.destroy()
    this.tray = null
  }

  private menu(): MenuItemConstructorOptions[] {
    const { savedAt } = this.planStore
    const age = savedAt ? `Stand: ${formatSavedAt(savedAt, new Date())}` : 'Kein Stundenplan'
    const { problem, isSyncing } = this.plan
    return [
      { label: problem?.error ?? age, enabled: false },
      { type: 'separator' },
      { label: 'Öffnen', click: () => this.emit('open') },
      {
        label: isSyncing ? 'Wird aktualisiert…' : 'Aktualisieren',
        enabled: !isSyncing && !this.account.isRejected && this.plan.pauseLeft === 0,
        click: () => this.emit('refresh')
      },
      { label: 'Beenden', click: () => app.quit() }
    ]
  }
}
