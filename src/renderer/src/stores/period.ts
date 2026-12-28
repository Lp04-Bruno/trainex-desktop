import { dateFromDayKey, formatDayShort, formatDayTitle, formatWeek } from '../lib/date'
import { weekOf } from '../lib/week'
import { useNow } from './clock'
import { useSchedule } from './schedule'
import { useView } from './view'

/** The shown day or week, in full and short. Null without a schedule. */
export function usePeriod(): { long: string; short: string } | null {
  const days = useSchedule((s) => s.days)
  const dayKey = useSchedule((s) => s.selectedDayKey)
  const inWeek = useView((s) => s.period === 'week')
  const now = new Date(useNow())
  if (!dayKey) return null

  if (inWeek) {
    const week = weekOf(days, dayKey)
    return formatWeek(week[0].date, week[week.length - 1].date, now)
  }
  const day = dateFromDayKey(dayKey)
  return { long: formatDayTitle(day, now), short: formatDayShort(day) }
}
