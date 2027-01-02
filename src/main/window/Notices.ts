import { Notification } from 'electron'
import { EventEmitter } from 'events'
import { dayKeyFromIso } from '../../shared/date'
import { toLessons } from '../../shared/plan/lessons'
import type { TrainexEvent } from '../../shared/plan/trainexEvent'
import { noticeFor } from '../plan/changeNotice'
import type { Reminder } from '../plan/Reminders'
import type { SettingsService } from '../settings/SettingsService'

export class Notices extends EventEmitter<{ click: [dayKey?: string] }> {
  // Referenced here, or a click on them would do nothing once they are garbage collected
  private latest: Notification[] = []

  constructor(private readonly settings: SettingsService) {
    super()
  }

  showNews(news: TrainexEvent[]): void {
    if (!this.settings.current.notifyChanges) return
    const lessons = toLessons(news, this.settings.current.subjects)
    this.show(noticeFor(lessons), dayKeyFromIso(lessons[0].start))
  }

  showReminder({ dayKey, ...text }: Reminder): void {
    this.show(text, dayKey)
  }

  showRejected(): void {
    const { notifyTomorrow, notifyLessons, notifyChanges } = this.settings.current
    if (!notifyTomorrow && !notifyLessons && !notifyChanges) return
    this.show({
      title: 'Stundenplan wird nicht mehr aktualisiert',
      body: 'TraiNex hat das gespeicherte Passwort abgelehnt. Bitte gib dein aktuelles Passwort ein.'
    })
  }

  private show(text: { title: string; body: string }, dayKey?: string): void {
    if (!Notification.isSupported()) return
    const notice = new Notification(text)
    notice.on('click', () => this.emit('click', dayKey))
    notice.show()
    this.latest = [...this.latest, notice].slice(-5)
  }
}
