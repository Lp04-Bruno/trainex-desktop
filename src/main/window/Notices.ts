import { Notification } from 'electron'
import { EventEmitter } from 'events'
import { dayKeyFromIso } from '../../shared/date'
import { toLessons } from '../../shared/plan/lessons'
import type { TrainexEvent } from '../../shared/plan/trainexEvent'
import { noticeFor } from '../plan/changeNotice'
import type { SettingsService } from '../settings/SettingsService'

export class Notices extends EventEmitter<{ click: [dayKey?: string] }> {
  // Referenced here, or a click on it would do nothing once it is garbage collected
  private last: Notification | null = null

  constructor(private readonly settings: SettingsService) {
    super()
  }

  showNews(news: TrainexEvent[]): void {
    const lessons = toLessons(news)
    this.show(noticeFor(lessons), dayKeyFromIso(lessons[0].start))
  }

  showRejected(): void {
    this.show({
      title: 'Stundenplan wird nicht mehr aktualisiert',
      body: 'TraiNex hat das gespeicherte Passwort abgelehnt. Bitte gib dein aktuelles Passwort ein.'
    })
  }

  private show(text: { title: string; body: string }, dayKey?: string): void {
    if (this.settings.current.notifyChanges === false || !Notification.isSupported()) return
    this.last = new Notification(text)
    this.last.on('click', () => this.emit('click', dayKey))
    this.last.show()
  }
}
