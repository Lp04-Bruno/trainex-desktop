import { dateFromDayKey, dayKeyFromIso, formatRelativeInGerman } from './date'
import type { Lesson } from './lessons'
import { kindLabelFromEvent } from './trainexEvent'

export type DayBucket = {
  key: string
  date: Date
  lessons: Lesson[]
}

export function groupByDay(lessons: Lesson[]): DayBucket[] {
  const map = new Map<string, Lesson[]>()
  for (const lesson of lessons) {
    const key = dayKeyFromIso(lesson.start)
    const list = map.get(key)
    if (list) list.push(lesson)
    else map.set(key, [lesson])
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, list]) => ({ key, date: dateFromDayKey(key), lessons: list }))
}

export type Timeline = {
  currentId: string | null
  nextId: string | null
  currentPillText: string
  nextPillText: string
}

/** Which lesson of a day is running and which one is next. */
export function timelineOf(lessons: Lesson[], nowMs: number): Timeline {
  let current: Lesson | null = null
  let next: Lesson | null = null
  let nextStartMs = Number.POSITIVE_INFINITY

  for (const ev of lessons) {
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
    currentId: current?.id ?? null,
    nextId: next?.id ?? null,
    currentPillText: current ? endsText(current, nowMs) : '',
    nextPillText: next ? startsText(next, nowMs) : ''
  }
}

function endsText(ev: Lesson, nowMs: number): string {
  const rel = formatRelativeInGerman(new Date(ev.end).getTime() - nowMs)
  return `${kindLabelFromEvent(ev.parts[0]).noun} endet ${rel}`
}

function startsText(ev: Lesson, nowMs: number): string {
  const rel = formatRelativeInGerman(new Date(ev.start).getTime() - nowMs)
  const { nextPrefix } = kindLabelFromEvent(ev.parts[0])
  return rel === 'jetzt' ? `${nextPrefix} startet jetzt` : `${nextPrefix} ${rel}`
}
