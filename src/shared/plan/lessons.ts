import { dayKeyFromIso } from '../date'
import type { Subjects } from '../settings'
import {
  lecturerOf,
  subjectAndRoom,
  titleOf,
  type Change,
  type Room,
  type TrainexEvent
} from './trainexEvent'

export type Lesson = {
  id: string
  subject: string
  name: string
  module: string | null
  note: string | null
  room: Room | null
  lecturer: string | null
  start: string
  end: string
  cancelled: boolean
  change?: Change
  calendar?: string
  parts: TrainexEvent[]
}

// TraiNex cuts a double lesson into two entries, 15 minutes apart. Longer breaks are shown.
const LONGEST_BREAK_MS = 29 * 60_000

export function toLessons(events: TrainexEvent[], subjects: Subjects = {}): Lesson[] {
  const lessons: Lesson[] = []
  const latest = new Map<string, Lesson>()

  for (const ev of events) {
    const { subject: joined, room } = subjectAndRoom(ev)
    const title = titleOf(joined, ev.description)
    const lecturer = lecturerOf(ev.description)
    const cancelled = Boolean(ev.cancelled)
    const { change, calendar } = ev
    const kind = typeof change === 'object' ? [change.room, Boolean(change.start)] : change
    const day = dayKeyFromIso(ev.start)
    const key = JSON.stringify([day, joined, title.note, room, lecturer, cancelled, kind, calendar])

    const before = latest.get(key)
    const breakMs = before ? Date.parse(ev.start) - Date.parse(before.end) : -1
    if (before && breakMs >= 0 && breakMs <= LONGEST_BREAK_MS) {
      before.end = ev.end
      before.parts.push(ev)
      if (typeof before.change === 'object' && typeof change === 'object') {
        before.change = { ...before.change, end: change.end }
      }
      continue
    }

    const { id, start, end } = ev
    const lesson = {
      id,
      ...title,
      name: subjects[title.subject]?.name ?? title.subject,
      room,
      lecturer,
      start,
      end,
      cancelled,
      change,
      calendar,
      parts: [ev]
    }
    latest.set(key, lesson)
    lessons.push(lesson)
  }
  return lessons
}

export function breaksOf({ parts }: Lesson): { start: string; end: string }[] {
  return parts
    .slice(1)
    .map((part, i) => ({ start: parts[i].end, end: part.start }))
    .filter(({ start, end }) => start !== end)
}
