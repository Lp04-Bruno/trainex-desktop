import { EventEmitter } from 'events'
import { addDays, dayKeyFromDate, dayKeyFromIso, formatTime } from '../../shared/date'
import type { Lesson } from '../../shared/plan/lessons'
import type { SettingsService } from '../settings/SettingsService'
import { fewLines, nameOf } from './changeNotice'
import type { ScheduleService } from './ScheduleService'

const MINUTE = 60_000
const AHEAD_MS = 15 * MINUTE
const EVENING_HOUR = 19

export type Reminder = { title: string; body: string; dayKey: string }

export class Reminders extends EventEmitter<{ due: [reminder: Reminder] }> {
  private checkedAt = Date.now()

  constructor(
    private readonly settings: Pick<SettingsService, 'current'>,
    private readonly schedule: Pick<ScheduleService, 'current'>
  ) {
    super()
  }

  start(): void {
    setTimeout(
      () => {
        this.start()
        this.check()
      },
      MINUTE - (Date.now() % MINUTE)
    )
  }

  /** Looks at everything since the last time, which is long ago after the PC has slept. */
  private check(): void {
    const [since, now] = [this.checkedAt, Date.now()]
    this.checkedAt = now
    const { notifyLessons, notifyTomorrow } = this.settings.current
    if (!notifyLessons && !notifyTomorrow) return

    const isDue = (at: number): boolean => since < at && at <= now
    const lessons = this.schedule.current.lessons.filter((lesson) => !lesson.cancelled)

    const soon = lessons.filter(({ start }) => {
      const startsAt = Date.parse(start)
      return isDue(startsAt - AHEAD_MS) && now < startsAt
    })
    if (notifyLessons && soon.length > 0) this.emit('due', reminderOf(soon))

    const tomorrow = dayKeyFromDate(addDays(new Date(now), 1))
    const then = lessons.filter(({ start }) => dayKeyFromIso(start) === tomorrow)
    if (notifyTomorrow && isDue(new Date(now).setHours(EVENING_HOUR, 0, 0, 0)) && then.length > 0) {
      const title = `Morgen ab ${formatTime(then[0].start)} Uhr`
      this.emit('due', { title, body: fewLines(then.map(lineOf)), dayKey: tomorrow })
    }
  }
}

function reminderOf(lessons: Lesson[]): Reminder {
  const [first] = lessons
  const dayKey = dayKeyFromIso(first.start)
  if (lessons.length > 1) {
    const title = `${lessons.length} Termine beginnen gleich`
    return { title, body: fewLines(lessons.map(lineOf)), dayKey }
  }
  const place = [first.room?.number, first.room?.building].filter(Boolean).join(', ')
  return { title: `${nameOf(first)} um ${formatTime(first.start)} Uhr`, body: place, dayKey }
}

const lineOf = (lesson: Lesson): string =>
  [`${formatTime(lesson.start)} Uhr: ${nameOf(lesson)}`, lesson.room?.number]
    .filter(Boolean)
    .join(', ')
