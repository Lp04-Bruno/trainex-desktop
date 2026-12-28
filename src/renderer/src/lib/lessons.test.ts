import { expect, it } from 'vitest'
import type { TrainexEvent } from './ics/parseIcs'
import { breaksOf, toLessons } from './lessons'

const ADDRESS = 'Private Hochschule // Musterweg 1 // 12345 Musterstadt'

/** An entry the way TraiNex writes it, on one day in local time. */
function entry(from: string, to: string, change: Partial<Entry> = {}): TrainexEvent {
  const { subject, room, lecturer, cancelled } = { ...ENTRY, ...change }
  return {
    id: from,
    summary: [subject, room, 'phwt_trainex'].filter(Boolean).join(' - '),
    start: new Date(`2027-01-11T${from}`).toISOString(),
    end: new Date(`2027-01-11T${to}`).toISOString(),
    location: `${room} - ${ADDRESS}`.trim(),
    description: `${subject} - ${room} - Kurs 2026/${lecturer}  ab ${from} Uhr - Hinweis`,
    ...(cancelled ? { cancelled } : {})
  }
}
type Entry = { subject: string; room: string; lecturer: string; cancelled: boolean }
const ENTRY: Entry = {
  subject: 'Recht (VL/ÜB)',
  room: 'SEM 1.12 (Hauptgebäude)',
  lecturer: 'Muster-Beispiel Kim',
  cancelled: false
}

it('takes subject, room, building and lecturer apart', () => {
  const [plain, noRoom, dash, foreign] = toLessons([
    entry('08:15', '09:45'),
    entry('10:30', '12:00', { subject: 'Projekttag', room: '' }),
    entry('13:00', '14:30', { subject: 'Klausur - Teil 2', room: 'LAB U.07' }),
    { ...entry('15:00', '16:30'), summary: 'Lerngruppe - Recht', location: 'Bibliothek' }
  ])
  expect(plain).toMatchObject({
    subject: 'Recht (VL/ÜB)',
    room: { number: 'SEM 1.12', building: 'Hauptgebäude' },
    lecturer: 'Muster-Beispiel Kim'
  })
  // The address of the PHWT is no room
  expect(noRoom).toMatchObject({ subject: 'Projekttag', room: null })
  expect(dash).toMatchObject({ subject: 'Klausur - Teil 2', room: { number: 'LAB U.07' } })
  expect(foreign).toMatchObject({ subject: 'Lerngruppe - Recht', room: { number: 'Bibliothek' } })
})

it('joins a double lesson and keeps its break', () => {
  // Another course at the same time must not come in between
  const parallel = { subject: 'Sport', room: 'Halle' }
  const lessons = toLessons([
    entry('08:15', '09:45'),
    entry('08:15', '09:45', parallel),
    entry('10:00', '11:30'),
    entry('10:00', '11:30', parallel)
  ])
  expect(lessons.map((l) => [l.subject, l.parts.length])).toEqual([
    ['Recht (VL/ÜB)', 2],
    ['Sport', 2]
  ])
  expect(lessons[0].end).toBe(new Date('2027-01-11T11:30').toISOString())
  expect(breaksOf(lessons[0])).toEqual([
    {
      start: new Date('2027-01-11T09:45').toISOString(),
      end: new Date('2027-01-11T10:00').toISOString()
    }
  ])
})

it.each([
  ['another room', '10:00', { room: 'SEM 1.15 (Hauptgebäude)' }],
  ['another lecturer', '10:00', { lecturer: 'Probe Toni' }],
  ['a cancelled half', '10:00', { cancelled: true }],
  ['a long break', '10:15', {}]
])('keeps the halves apart: %s', (_, from, change) => {
  expect(toLessons([entry('08:15', '09:45'), entry(from, '11:30', change)])).toHaveLength(2)
})
