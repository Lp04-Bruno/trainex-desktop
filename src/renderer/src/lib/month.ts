import { addDays, dateFromDayKey } from '../../../shared/date'
import type { DayBucket } from './schedule'
import { daysFrom } from './week'

export const monthKeyOf = (dayKey: string): string => dayKey.slice(0, 7)

export function monthOf(days: DayBucket[], dayKey: string): DayBucket[][] {
  const month = monthKeyOf(dayKey)
  const first = dateFromDayKey(`${month}-01`)
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0)

  const weeks: DayBucket[][] = []
  let monday = addDays(first, -((first.getDay() + 6) % 7))
  for (; monday <= last; monday = addDays(monday, 7)) weeks.push(daysFrom(days, monday))

  const isShown = (i: number): boolean => i < 5 || weeks.some((week) => week[i].lessons.length > 0)
  return weeks
    .map((week) => week.filter((_, i) => isShown(i)))
    .filter((week) => week.some((day) => monthKeyOf(day.key) === month))
}

export function shortNameOf(subject: string): { name: string; number: string } {
  const [, name, number] = subject.match(/^(.+?) ([IVX]+|\d+)(?:\/.*)?$/) ?? []
  return name ? { name, number } : { name: subject, number: '' }
}
