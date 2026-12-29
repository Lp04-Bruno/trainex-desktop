import { dateFromDayKey, dayKeyFromDate, dayKeyFromIso } from '../../../shared/date'
import type { Lesson } from '../../../shared/lessons'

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

/** Day keys, both included */
export type Range = { from: string; to: string }

/** From the first to the last lesson. When it was loaded there was at least that day to tell about. */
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

const SHORTEST_PAUSE_MS = 30 * 60_000

/** The free time before a lesson of a day, 0 if it is too short to mention. */
export function pauseBefore(lessons: Lesson[], index: number): number {
  if (index === 0) return 0
  // Not only the one before: a longer lesson may run in parallel
  const lastEnd = Math.max(...lessons.slice(0, index).map((lesson) => Date.parse(lesson.end)))
  const pause = Date.parse(lessons[index].start) - lastEnd
  return pause >= SHORTEST_PAUSE_MS ? pause : 0
}

/** The first lesson after a day that takes place. */
export function nextLessonAfter(days: DayBucket[], dayKey: string): Lesson | undefined {
  return days
    .filter((day) => day.key > dayKey)
    .flatMap((day) => day.lessons)
    .find((lesson) => !lesson.cancelled)
}
