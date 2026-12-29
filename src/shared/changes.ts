import { addDays, dayKeyFromDate, dayKeyFromIso, formatTime } from './date'
import { subjectAndRoom, type Change, type Room, type TrainexEvent } from './trainexEvent'

/** A schedule as TraiNex delivered it in a month, such as "2027-01": the rest of it and what follows. */
export type LoadedPlan = { month: string; events: TrainexEvent[] }

/** Changes are announced this far ahead. */
const DAYS_AHEAD = 7

/**
 * Compares two schedules. TraiNex neither numbers its entries nor marks cancelled ones, they are just
 * missing. So entries are recognised by subject and time, and a missing one counts as cancelled if
 * the new schedule covers its day.
 *
 * changed: every entry ahead that carries a change, also from earlier comparisons.
 * news: those of the next days that this comparison has found, the earliest first.
 */
export function findChanges(
  before: LoadedPlan,
  after: LoadedPlan,
  now: Date
): { changed: TrainexEvent[]; news: TrainexEvent[] } {
  // An empty calendar is more likely a problem of TraiNex than the end of all lessons
  if (before.events.length === 0 || after.events.length === 0) return { changed: [], news: [] }

  const isAhead = (ev: TrainexEvent): boolean => Date.parse(ev.end) > now.getTime()
  const lastDay = dayKeyFromDate(addDays(now, DAYS_AHEAD))
  const isSoon = (ev: TrainexEvent): boolean => dayKeyFromIso(ev.start) <= lastDay

  const changed: TrainexEvent[] = []
  const news: TrainexEvent[] = []
  const report = (ev: TrainexEvent, change: Change): void => {
    const marked = { ...ev, change }
    changed.push(marked)
    if (isSoon(ev)) news.push(marked)
  }

  const known = new Set(before.events.filter(isAhead))
  let left = after.events.filter(isAhead)
  // The best match first, so that parallel groups of a subject are not mixed up
  for (const matches of [isSameEntry, isSameTime, isSameDay]) {
    left = left.filter((ev) => {
      const old = [...known].find((candidate) => matches(candidate, ev))
      if (!old) return true
      known.delete(old)
      const change = changeBetween(old, ev)
      if (change) report(ev, change)
      else if (old.change) changed.push({ ...ev, change: old.change })
      return false
    })
  }

  for (const ev of left) {
    // Later ones are the schedule growing, not a change of it
    if (!ev.cancelled && isSoon(ev) && covers(before, ev)) report(ev, 'added')
  }
  for (const ev of known) {
    if (!covers(after, ev)) continue
    if (!ev.cancelled) report({ ...ev, cancelled: true }, 'cancelled')
    else if (ev.change) changed.push(ev)
  }
  return { changed, news: news.sort(byStart) }
}

/** The schedule with its changes, including cancelled entries that TraiNex no longer has. */
export function withChanges(events: TrainexEvent[], changed: TrainexEvent[]): TrainexEvent[] {
  const byId = new Map(changed.map((ev) => [ev.id, ev]))
  const known = new Set(events.map((ev) => ev.id))
  return [
    ...events.map((ev) => byId.get(ev.id) ?? ev),
    ...changed.filter((ev) => !known.has(ev.id))
  ].sort(byStart)
}

/** "statt SEM 1.12", or "neu" if there was no room. Null if the room is the same. */
export function formerRoom(change: Change | undefined): string | null {
  if (typeof change !== 'object' || change.room === undefined) return null
  return change.room ? `statt ${change.room}` : 'neu'
}

/** "statt 08:15 bis 09:45 Uhr". Null if the time is the same. */
export function formerTime(change: Change | undefined): string | null {
  if (typeof change !== 'object' || !change.start || !change.end) return null
  return `statt ${formatTime(change.start)} bis ${formatTime(change.end)} Uhr`
}

const byStart = (a: TrainexEvent, b: TrainexEvent): number => a.start.localeCompare(b.start)

type Match = (old: TrainexEvent, ev: TrainexEvent) => boolean

const isSameEntry: Match = (old, ev) => old.id === ev.id
const isSameSubject: Match = (old, ev) => subjectAndRoom(old).subject === subjectAndRoom(ev).subject
const isSameTime: Match = (old, ev) =>
  old.start === ev.start && old.end === ev.end && isSameSubject(old, ev)
/** Moved within its day. On another day it is a cancelled lesson and a new one. */
const isSameDay: Match = (old, ev) =>
  !old.cancelled &&
  !ev.cancelled &&
  dayKeyFromIso(old.start) === dayKeyFromIso(ev.start) &&
  isSameSubject(old, ev)

function changeBetween(old: TrainexEvent, ev: TrainexEvent): Change | null {
  if (ev.cancelled) return old.cancelled ? null : 'cancelled'
  if (old.cancelled) return 'added'

  const room = roomBefore(subjectAndRoom(old).room, subjectAndRoom(ev).room)
  const moved = old.start !== ev.start || old.end !== ev.end
  if (room === null && !moved) return null
  return {
    ...(typeof old.change === 'object' ? old.change : {}),
    ...(room === null ? {} : { room }),
    ...(moved ? { start: old.start, end: old.end } : {})
  }
}

/** Null if it is still the same. */
function roomBefore(old: Room | null, now: Room | null): string | null {
  if (old?.number !== now?.number) return old?.number ?? ''
  return old?.building === now?.building ? null : (old?.building ?? '')
}

function covers({ month, events }: LoadedPlan, ev: TrainexEvent): boolean {
  const day = dayKeyFromIso(ev.start)
  if (day.startsWith(month)) return true
  const days = events.map((known) => dayKeyFromIso(known.start)).sort()
  return day >= days[0] && day <= days[days.length - 1]
}
