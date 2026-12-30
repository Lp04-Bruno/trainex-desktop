import { subjectAndRoom, type TrainexEvent } from '../../../shared/plan/trainexEvent'

const keyOf = (ev: TrainexEvent, start: string, end: string): string =>
  JSON.stringify([subjectAndRoom(ev).subject, start, end])

export function withoutDoubles(calendars: TrainexEvent[][]): TrainexEvent[][] {
  const known = new Set<string>()
  return calendars.map((events) => {
    const added = events.filter((ev) => !known.has(keyOf(ev, ev.start, ev.end)))
    for (const ev of events) {
      known.add(keyOf(ev, ev.start, ev.end))
      if (typeof ev.change === 'object' && ev.change.start && ev.change.end) {
        known.add(keyOf(ev, ev.change.start, ev.change.end))
      }
    }
    return added
  })
}
