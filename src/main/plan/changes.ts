import { addDays, dayKeyFromDate, dayKeyFromIso } from '../../shared/date'
import {
  subjectAndRoom,
  type Change,
  type Room,
  type TrainexEvent
} from '../../shared/plan/trainexEvent'

export type LoadedPlan = { month: string; events: TrainexEvent[] }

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
    if (!ev.cancelled && isSoon(ev) && covers(before, ev)) report(ev, 'added')
  }
  for (const ev of known) {
    if (!covers(after, ev)) continue
    if (!ev.cancelled) report({ ...ev, cancelled: true }, 'cancelled')
    else if (ev.change) changed.push(ev)
  }
  return { changed, news: news.sort(byStart) }
}

export function withChanges(events: TrainexEvent[], changed: TrainexEvent[]): TrainexEvent[] {
  const byId = new Map(changed.map((ev) => [ev.id, ev]))
  const known = new Set(events.map((ev) => ev.id))
  return [
    ...events.map((ev) => byId.get(ev.id) ?? ev),
    ...changed.filter((ev) => !known.has(ev.id))
  ].sort(byStart)
}

const byStart = (a: TrainexEvent, b: TrainexEvent): number => a.start.localeCompare(b.start)

type Match = (old: TrainexEvent, ev: TrainexEvent) => boolean

const isSameEntry: Match = (old, ev) => old.id === ev.id
const isSameSubject: Match = (old, ev) => subjectAndRoom(old).subject === subjectAndRoom(ev).subject
const isSameTime: Match = (old, ev) =>
  old.start === ev.start && old.end === ev.end && isSameSubject(old, ev)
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
