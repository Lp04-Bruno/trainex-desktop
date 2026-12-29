import type { LoadedPlan } from './changes'
import { dayKeyFromDate, dayKeyFromIso } from './date'
import type { TrainexEvent } from './trainexEvent'

/** Lessons are kept this long, the rest of the month included. */
const MONTHS = 6

/**
 * TraiNex delivers the month that was asked for and everything after it. This is what stays of the
 * lessons that were saved before: earlier months, and lessons that are over and no longer delivered.
 */
export function keepEarlier(
  saved: TrainexEvent[],
  { month, events }: LoadedPlan,
  now: Date
): TrainexEvent[] {
  const oldest = dayKeyFromDate(new Date(now.getFullYear(), now.getMonth() - MONTHS, 1))
  const first = events.map((ev) => ev.start).sort()[0]
  return saved
    .filter((ev) => {
      const day = dayKeyFromIso(ev.start)
      const isOver = Date.parse(ev.end) <= now.getTime()
      const isBeforeDelivered = day < `${month}-01` || (isOver && (!first || ev.start < first))
      return day >= oldest && isBeforeDelivered
    })
    .map((ev) => ({ ...ev, change: undefined }))
}
