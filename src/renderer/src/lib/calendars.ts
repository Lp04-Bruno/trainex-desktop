import { subjectAndRoom, type TrainexEvent } from '../../../shared/trainexEvent'

const keyOf = (ev: TrainexEvent, start: string, end: string): string =>
  JSON.stringify([subjectAndRoom(ev).subject, start, end])

/**
 * What each calendar adds to the ones before it. The same subject at the same time is the same
 * lesson, even in another room: the calendar that comes first knows better.
 */
export function withoutDoubles(calendars: TrainexEvent[][]): TrainexEvent[][] {
  const known = new Set<string>()
  return calendars.map((events) => {
    const added = events.filter((ev) => !known.has(keyOf(ev, ev.start, ev.end)))
    for (const ev of events) {
      known.add(keyOf(ev, ev.start, ev.end))
      // An older file still has a moved lesson at the time it was moved from
      if (typeof ev.change === 'object' && ev.change.start && ev.change.end) {
        known.add(keyOf(ev, ev.change.start, ev.change.end))
      }
    }
    return added
  })
}
