import { dayKeyFromDate, dayKeyFromIso } from './date'
import type { TrainexEvent } from './trainexEvent'

/** Lessons are kept this long, the rest of the month included. */
const MONTHS = 6

/**
 * TraiNex delivers everything from today on, whatever month it is asked for. This is what stays of the
 * lessons that were saved before: those that are over and no longer delivered.
 */
export function keepEarlier(
  saved: TrainexEvent[],
  delivered: TrainexEvent[],
  now: Date
): TrainexEvent[] {
  const oldest = dayKeyFromDate(new Date(now.getFullYear(), now.getMonth() - MONTHS, 1))
  const first = delivered.map((ev) => ev.start).sort()[0]
  return saved
    .filter((ev) => {
      const isOver = Date.parse(ev.end) <= now.getTime()
      return isOver && dayKeyFromIso(ev.start) >= oldest && (!first || ev.start < first)
    })
    .map((ev) => ({ ...ev, change: undefined }))
}
