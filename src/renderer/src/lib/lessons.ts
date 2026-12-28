import { dayKeyFromIso } from './date'
import type { TrainexEvent } from './ics/parseIcs'
import { lecturerOf, subjectAndRoom, type Room } from './trainexEvent'

/** What the planner shows as one entry. */
export type Lesson = {
  id: string
  subject: string
  room: Room | null
  lecturer: string | null
  start: string // ISO
  end: string // ISO
  cancelled: boolean
  /** The entries of TraiNex behind it, with short breaks between them */
  parts: TrainexEvent[]
}

// TraiNex cuts a double lesson into two entries, 15 minutes apart. Longer breaks are shown.
const LONGEST_BREAK_MS = 29 * 60_000

/** Joins entries that follow each other with the same subject, room and lecturer. */
export function toLessons(events: TrainexEvent[]): Lesson[] {
  const lessons: Lesson[] = []
  // By everything that has to be the same, so that parallel lessons do not come in between
  const latest = new Map<string, Lesson>()

  for (const ev of events) {
    const { subject, room } = subjectAndRoom(ev)
    const lecturer = lecturerOf(ev.description)
    const cancelled = Boolean(ev.cancelled)
    const key = JSON.stringify([dayKeyFromIso(ev.start), subject, room, lecturer, cancelled])

    const before = latest.get(key)
    const breakMs = before ? Date.parse(ev.start) - Date.parse(before.end) : -1
    if (before && breakMs >= 0 && breakMs <= LONGEST_BREAK_MS) {
      before.end = ev.end
      before.parts.push(ev)
      continue
    }

    const { id, start, end } = ev
    const lesson = { id, subject, room, lecturer, start, end, cancelled, parts: [ev] }
    latest.set(key, lesson)
    lessons.push(lesson)
  }
  return lessons
}

/** The breaks inside a joined lesson. */
export function breaksOf({ parts }: Lesson): { start: string; end: string }[] {
  return parts
    .slice(1)
    .map((part, i) => ({ start: parts[i].end, end: part.start }))
    .filter(({ start, end }) => start !== end)
}
