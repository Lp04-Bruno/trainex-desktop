import { dateFromDayKey, dayKeyFromDate, dayKeyFromIso } from '../../../shared/date'
import type { Lesson } from '../../../shared/plan/lessons'
import { formerRoom, formerTime, isExam } from '../../../shared/plan/trainexEvent'

export type DayBucket = {
  key: string
  date: Date
  lessons: Lesson[]
}

export function groupByDay(lessons: Lesson[]): DayBucket[] {
  const map = new Map<string, Lesson[]>()
  for (const lesson of lessons) {
    const key = dayKeyFromIso(lesson.start)
    const list = map.get(key)
    if (list) list.push(lesson)
    else map.set(key, [lesson])
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, list]) => ({ key, date: dateFromDayKey(key), lessons: list }))
}

export type Range = { from: string; to: string }

export function loadedRange(days: DayBucket[], loadedAt: Date): Range {
  const keys = [...days.map((day) => day.key), dayKeyFromDate(loadedAt)].sort()
  return { from: keys[0], to: keys[keys.length - 1] }
}

export const isLoaded = (range: Range | null, dayKey: string): boolean =>
  range !== null && dayKey >= range.from && dayKey <= range.to

export function stateOf(lesson: Lesson, nowMs: number): 'past' | 'current' | 'later' {
  if (Date.parse(lesson.end) <= nowMs) return 'past'
  return Date.parse(lesson.start) <= nowMs ? 'current' : 'later'
}

export const isExamAhead = (lesson: Lesson, nowMs: number): boolean =>
  isExam(lesson.note) && !lesson.cancelled && stateOf(lesson, nowMs) !== 'past'

export function glanceAt(days: DayBucket[], nowMs: number): { first: Lesson[]; after: Lesson[] } {
  const open = days
    .flatMap((day) => day.lessons)
    .filter((lesson) => !lesson.cancelled && stateOf(lesson, nowMs) !== 'past')
  const running = open.filter((lesson) => stateOf(lesson, nowMs) === 'current')
  const first = running.length > 0 ? running : open.slice(0, 1)
  return { first, after: open.filter((lesson) => !first.includes(lesson)).slice(0, 3) }
}

export type ExamAhead = { exam: Lesson; lessonsLeft: number }

export function nextExams(days: DayBucket[], nowMs: number): ExamAhead[] {
  const ahead = days
    .flatMap((day) => day.lessons)
    .filter((lesson) => !lesson.cancelled && stateOf(lesson, nowMs) === 'later')
  return ahead
    .filter((lesson) => isExam(lesson.note))
    .slice(0, 3)
    .map((exam) => ({
      exam,
      lessonsLeft: ahead.filter(
        ({ subject, note, start }) =>
          subject === exam.subject && !isExam(note) && start < exam.start
      ).length
    }))
}

export function newChanges(before: DayBucket[], after: DayBucket[]): string[] {
  const look = ({ start, end, subject, room, cancelled, change }: Lesson): string =>
    JSON.stringify([
      [start, end, subject, room?.number, cancelled],
      change && [change === 'added', formerRoom(change), formerTime(change)]
    ])
  const known = new Set(before.flatMap((day) => day.lessons.map(look)))
  return after
    .flatMap((day) => day.lessons)
    .filter((lesson) => lesson.change && !known.has(look(lesson)))
    .map((lesson) => lesson.id)
}

const SHORTEST_PAUSE_MS = 30 * 60_000

export function pauseBefore(lessons: Lesson[], index: number): number {
  if (index === 0) return 0
  const lastEnd = Math.max(...lessons.slice(0, index).map((lesson) => Date.parse(lesson.end)))
  const pause = Date.parse(lessons[index].start) - lastEnd
  return pause >= SHORTEST_PAUSE_MS ? pause : 0
}

export function nextLessonAfter(days: DayBucket[], dayKey: string): Lesson | undefined {
  return days
    .filter((day) => day.key > dayKey)
    .flatMap((day) => day.lessons)
    .find((lesson) => !lesson.cancelled)
}
