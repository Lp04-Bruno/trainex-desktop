import { dateFromDayKey, dayKeyFromIso, formatRelativeInGerman } from './date'
import type { TrainexEvent } from './ics/parseIcs'
import { kindLabelFromEvent } from './trainexEvent'

export type DayBucket = {
  key: string
  date: Date
  events: TrainexEvent[]
}

export function groupByDay(events: TrainexEvent[]): DayBucket[] {
  const map = new Map<string, TrainexEvent[]>()
  for (const ev of events) {
    const key = dayKeyFromIso(ev.start)
    const list = map.get(key)
    if (list) list.push(ev)
    else map.set(key, [ev])
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, list]) => ({ key, date: dateFromDayKey(key), events: list }))
}

export type Timeline = {
  currentEventId: string | null
  nextEventId: string | null
  currentPillText: string
  nextPillText: string
}

/** Which event of a day is running and which one is next. */
export function timelineOf(events: TrainexEvent[], nowMs: number): Timeline {
  let current: TrainexEvent | null = null
  let next: TrainexEvent | null = null
  let nextStartMs = Number.POSITIVE_INFINITY

  for (const ev of events) {
    if (ev.cancelled) continue
    const startMs = new Date(ev.start).getTime()
    const endMs = new Date(ev.end).getTime()
    if (startMs <= nowMs && nowMs < endMs) {
      current = ev
    } else if (startMs > nowMs && startMs < nextStartMs) {
      next = ev
      nextStartMs = startMs
    }
  }

  return {
    currentEventId: current?.id ?? null,
    nextEventId: next?.id ?? null,
    currentPillText: current ? endsText(current, nowMs) : '',
    nextPillText: next ? startsText(next, nowMs) : ''
  }
}

function endsText(ev: TrainexEvent, nowMs: number): string {
  const rel = formatRelativeInGerman(new Date(ev.end).getTime() - nowMs)
  return `${kindLabelFromEvent(ev).noun} endet ${rel}`
}

function startsText(ev: TrainexEvent, nowMs: number): string {
  const rel = formatRelativeInGerman(new Date(ev.start).getTime() - nowMs)
  const { nextPrefix } = kindLabelFromEvent(ev)
  return rel === 'jetzt' ? `${nextPrefix} startet jetzt` : `${nextPrefix} ${rel}`
}
