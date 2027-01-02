import { formatTime } from '../date'

export type TrainexEvent = {
  id: string
  summary: string
  start: string
  end: string
  location?: string
  description?: string
  categories?: string[]
  cancelled?: boolean
  change?: Change
  calendar?: string
}

export type Change = 'cancelled' | 'added' | { room?: string; start?: string; end?: string }

export type Room = { number: string; building: string | null }

/**
 * TraiNex packs subject and room into the title: "Mathematik II - SEM 2.04 (H3) - phwt_trainex".
 * The location repeats the room in front of the address of the PHWT: "SEM 2.04 (H3) - Private …".
 */
export function subjectAndRoom(ev: Pick<TrainexEvent, 'summary' | 'location'>): {
  subject: string
  room: Room | null
} {
  const parts = ev.summary
    .split(' - ')
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter((part) => part && !/^phwt_trainex$/i.test(part))

  const place = ev.location && ` ${ev.location}`.split(' - ')[0].replace(/\s+/g, ' ').trim()
  const last = parts.length > 1 ? parts[parts.length - 1] : undefined
  const roomInTitle = last !== undefined && (ev.location === undefined || last === place)
  const subject = (roomInTitle ? parts.slice(0, -1) : parts).join(' - ')

  return {
    subject: subject || ev.summary.trim(),
    room: toRoom(roomInTitle ? last : place)
  }
}

export type Title = { subject: string; module: string | null; note: string | null }

/**
 * TraiNex joins more into the subject: "Wahlpflichtmodul I - Programmierung in C/C++/Klausur". The group
 * in the description, "… - Grp. Programmierung in C/C++ (WPM I)  ab 08:15 Uhr - …", tells which part
 * is the subject itself. Without that proof the title stays in one piece.
 */
export function titleOf(joined: string, description: string | undefined): Title {
  const [, before, last] = joined.match(/^(.+)\/([^/]+)$/) ?? []
  const whole = isExam(last)
    ? { subject: before, module: null, note: last }
    : { subject: joined, module: null, note: null }
  const flat = description?.replace(/\s+/g, ' ') ?? ''
  const group = flat.match(/ - Grp\. (.+?)(?: \([^()]*\))? ab \d\d:\d\d Uhr/)?.[1]
  if (!group) return whole

  const at = joined.startsWith(group) ? 0 : joined.indexOf(` - ${group}`) + 3
  const rest = joined.slice(at + group.length)
  if (at === 2 || (rest && !rest.startsWith('/'))) {
    if (whole.note) return whole
    const kind = group.match(/^(Labor|Übung|Praktikum|Seminar|Tutorium) /)?.[1]
    return { ...whole, note: kind && !joined.includes(kind) ? kind : null }
  }
  return {
    subject: group,
    module: at ? joined.slice(0, at - 3) : null,
    note: rest.slice(1).trim() || null
  }
}

export const isExam = (note: string | null | undefined): boolean =>
  /(^|[^\p{L}])(nach|wiederholungs|modul)?-?(klausur|prüfung)(?!\p{L})/iu.test(note ?? '') &&
  !/vorbereit|einsicht|besprech|fragen/i.test(note ?? '')

function toRoom(text: string | undefined): Room | null {
  if (!text) return null
  const [, number, building] = text.match(/^(.+?) ?\(([^()]+)\)$/) ?? []
  return number ? { number, building } : { number: text, building: null }
}

/**
 * They stand at the end of the description: "… ab 08:15 Uhr - … (Leiter/-in: Kim //Co-Leiter/-in: Toni )".
 * Extra dates name them behind the course instead: "… - Informatik 2024/Kim  ab 08:15 Uhr - …".
 */
export function lecturerOf(description: string | undefined): string | null {
  const flat = description?.replace(/\s+/g, ' ') ?? ''
  const names = [...flat.matchAll(/\p{L}+\/-\p{L}+: ?([^()]*?) ?(?=\/\/|\)|$)/gu)].map((m) => m[1])
  const behindCourse = flat.match(/ \d{4}\/(\p{L}[^/()]*?) ab \d\d:\d\d Uhr/u)?.[1]
  return [...new Set(names)].filter(Boolean).join(', ') || behindCourse || null
}

export function formatTermineCount(count: number): string {
  return count === 1 ? '1 Termin' : `${count} Termine`
}

export function formerRoom(change: Change | undefined): string | null {
  if (typeof change !== 'object' || change.room === undefined) return null
  return change.room ? `statt ${change.room}` : 'neu'
}

export function formerTime(change: Change | undefined): string | null {
  if (typeof change !== 'object' || !change.start || !change.end) return null
  return `statt ${formatTime(change.start)} bis ${formatTime(change.end)} Uhr`
}
