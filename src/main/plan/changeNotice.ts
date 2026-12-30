import { formatDayShort, formatTime } from '../../shared/date'
import type { Lesson } from '../../shared/plan/lessons'
import { formerRoom } from '../../shared/plan/trainexEvent'

const MOST_LINES = 3

export function noticeFor(lessons: Lesson[]): { title: string; body: string } {
  if (lessons.length === 1) {
    const [lesson] = lessons
    return { title: titleOf(lesson), body: `${lesson.subject}\n${detailsOf(lesson)}` }
  }
  const lines = lessons.slice(0, MOST_LINES).map(lineOf)
  const more = lessons.length - lines.length
  return {
    title: `${lessons.length} Änderungen in den nächsten 7 Tagen`,
    body: [...lines, ...(more > 0 ? [`und ${more} weitere`] : [])].join('\n')
  }
}

function titleOf({ change }: Lesson): string {
  if (change === 'cancelled') return 'Termin abgesagt'
  if (typeof change !== 'object') return 'Neuer Termin'
  return change.start ? 'Termin verschoben' : 'Raum geändert'
}

function detailsOf({ start, room, change }: Lesson): string {
  const before = typeof change === 'object' && change.start
  const time = `${formatTime(start)}${before ? ` statt ${formatTime(before)}` : ''} Uhr`
  const place = [room?.number ?? (formerRoom(change) && 'kein Raum'), formerRoom(change)]
  return [formatDayShort(new Date(start)), time, place.filter(Boolean).join(' ')]
    .filter(Boolean)
    .join(', ')
}

function lineOf({ subject, start, room, change }: Lesson): string {
  const what =
    change === 'cancelled'
      ? 'abgesagt'
      : typeof change !== 'object'
        ? `neu um ${formatTime(start)} Uhr`
        : change.start
          ? `jetzt um ${formatTime(start)} Uhr`
          : room
            ? `jetzt in ${room.number}`
            : 'jetzt ohne Raum'
  return `${formatDayShort(new Date(start))}: ${subject} ${what}`
}
