import { addDays, dateFromDayKey, dayKeyFromDate } from '../../../shared/date'
import type { Lesson } from '../../../shared/lessons'
import type { DayBucket } from './schedule'

/** Seven days in a row. */
export function daysFrom(days: DayBucket[], monday: Date): DayBucket[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i)
    const key = dayKeyFromDate(date)
    return days.find((known) => known.key === key) ?? { key, date, lessons: [] }
  })
}

/** Monday to Friday, and the days of the weekend that have lessons. */
export function weekOf(days: DayBucket[], dayKey: string): DayBucket[] {
  const day = dateFromDayKey(dayKey)
  const monday = addDays(day, -((day.getDay() + 6) % 7))
  return daysFrom(days, monday).filter((shown, i) => i < 5 || shown.lessons.length > 0)
}

/** The day to open when browsing to a week or month: today, else the first one with lessons. */
export function openingDayOf(shownDays: DayBucket[], todayKey: string): string {
  const day =
    shownDays.find((shown) => shown.key === todayKey) ??
    shownDays.find((shown) => shown.lessons.length > 0)
  return (day ?? shownDays[0]).key
}

const LONG_MS = 8 * 60 * 60_000

/** Fills the day, so it stands above it. A day full of joined lessons does not count. */
export const isLong = ({ parts }: Lesson): boolean =>
  parts.some((part) => Date.parse(part.end) - Date.parse(part.start) >= LONG_MS)

/** A lesson on the time axis, in minutes of the day. Parallel lessons share the width in lanes. */
export type Block = { lesson: Lesson; from: number; to: number; lane: number; lanes: number }

/** Expects the lessons in the order of their start. */
export function blocksOf(lessons: Lesson[]): Block[] {
  const blocks: Block[] = []
  // Everything that touches each other gets the same number of lanes
  let group: Block[] = []

  for (const lesson of lessons.filter((l) => !isLong(l))) {
    const start = new Date(lesson.start)
    const from = start.getHours() * 60 + start.getMinutes()
    const minutes = (Date.parse(lesson.end) - start.getTime()) / 60_000
    const to = Math.min(24 * 60, from + Math.max(15, minutes))

    if (group.every((block) => block.to <= from)) group = []
    const taken = group.filter((block) => block.to > from).map((block) => block.lane)
    let lane = 0
    while (taken.includes(lane)) lane++

    const block = { lesson, from, to, lane, lanes: 1 }
    group.push(block)
    blocks.push(block)
    const lanes = Math.max(...group.map((b) => b.lane + 1))
    for (const member of group) member.lanes = lanes
  }
  return blocks
}

/** The full hours around all blocks, null if there are none. */
export function axisOf(blocks: Block[]): { from: number; to: number } | null {
  if (blocks.length === 0) return null
  return {
    from: Math.floor(Math.min(...blocks.map((block) => block.from)) / 60) * 60,
    to: Math.ceil(Math.max(...blocks.map((block) => block.to)) / 60) * 60
  }
}
