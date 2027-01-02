import { expect, it } from 'vitest'
import { isExam, type TrainexEvent } from './trainexEvent'
import { breaksOf, toLessons } from './lessons'

const ADDRESS = 'Private Hochschule // Musterweg 1 // 12345 Musterstadt'

function entry(from: string, to: string, change: Partial<Entry> = {}): TrainexEvent {
  const { subject, room, lecturers, cancelled } = { ...ENTRY, ...change }
  const names = lecturers.map((name) => `Leiter/-in: ${name} `).join('//Co-')
  return {
    id: from,
    summary: [subject, room, 'phwt_trainex'].filter(Boolean).join(' - '),
    start: new Date(`2027-01-11T${from}`).toISOString(),
    end: new Date(`2027-01-11T${to}`).toISOString(),
    location: `${room} - ${ADDRESS}`.trim(),
    description: `${subject} - ${room} - ${subject} (Kurs)  ab ${from} Uhr - Hinweis (${names})`,
    ...(cancelled ? { cancelled } : {})
  }
}
type Entry = { subject: string; room: string; lecturers: string[]; cancelled: boolean }
const ENTRY: Entry = {
  subject: 'Recht (VL/ÜB)',
  room: 'SEM 1.12 (Hauptgebäude)',
  lecturers: ['Muster-Beispiel Kim'],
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
  expect(noRoom).toMatchObject({ subject: 'Projekttag', room: null })
  expect(dash).toMatchObject({ subject: 'Klausur - Teil 2', room: { number: 'LAB U.07' } })
  expect(foreign).toMatchObject({ subject: 'Lerngruppe - Recht', room: { number: 'Bibliothek' } })
})

it('names all lecturers, also of a subject with a slash', () => {
  const [both, nobody] = toLessons([
    entry('08:15', '09:45', { subject: 'C/C++', lecturers: ['Muster Kim', 'Probe Toni'] }),
    entry('10:00', '11:30', { subject: 'C/C++', lecturers: [] })
  ])
  expect(both).toMatchObject({ subject: 'C/C++', lecturer: 'Muster Kim, Probe Toni' })
  expect(nobody).toMatchObject({ subject: 'C/C++', lecturer: null })
})

it('names the lecturer behind the course', () => {
  const [extra] = toLessons([
    {
      ...entry('08:15', '09:45'),
      description: 'Recht - SEM 1.12 (H1) - Informatik 2024/Kim Muster  ab 08:15 Uhr - Hinweis.'
    }
  ])
  expect(extra.lecturer).toBe('Kim Muster')
})

it('joins a double lesson and keeps its break', () => {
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
  ['another lecturer', '10:00', { lecturers: ['Probe Toni'] }],
  ['a cancelled half', '10:00', { cancelled: true }],
  ['a long break', '10:15', {}]
])('keeps the halves apart: %s', (_, from, change) => {
  expect(toLessons([entry('08:15', '09:45'), entry(from, '11:30', change)])).toHaveLength(2)
})

it.each([
  ['Technik I/Vorlesung', 'Technik I', null, 'Technik I', 'Vorlesung'],
  [
    'Modul I - Programmieren in C/C++',
    'Programmieren in C/C++ (WPM I)',
    'Modul I',
    'Programmieren in C/C++',
    null
  ],
  [
    'Modul I - Programmieren in C/C++/Klausur',
    'Programmieren in C/C++ (WPM I)',
    'Modul I',
    'Programmieren in C/C++',
    'Klausur'
  ],
  ['Technik I', 'Labor Tehcnik I', null, 'Technik I', 'Labor'],
  ['Technik I/Klausur', 'Technik 1', null, 'Technik I', 'Klausur'],
  ['Programmieren in C/C++', 'Informatik', null, 'Programmieren in C/C++', null],
  ['Technik II/Vorlesung', 'Technik I', null, 'Technik II/Vorlesung', null]
])('splits "%s" only where the group "%s" proves it', (joined, group, module, subject, note) => {
  const description = `${joined} - SEM 1.12 - Grp. ${group}  ab 08:15 Uhr - Hinweis.`
  const [lesson] = toLessons([{ ...entry('08:15', '09:45', { subject: joined }), description }])
  expect(lesson).toMatchObject({ subject, module, note })
})

it('takes only the exam itself for one', () => {
  const notes = ['Klausur', 'Nachklausur', 'Mündliche Prüfung', 'Klausur Teil 2']
  const others = ['Vorlesung', 'Klausurvorbereitung', 'Vorbereitung Klausur', 'Prüfungsfragen']
  expect([...notes, ...others].filter(isExam)).toEqual(notes)
})

it('gives a lesson the name the user has chosen for its subject', () => {
  const events = [entry('08:15', '09:45', { subject: 'Mathematik II/Klausur' })]
  expect(toLessons(events, { 'Mathematik II': { name: 'Mathe 2' } })[0]).toMatchObject({
    subject: 'Mathematik II',
    name: 'Mathe 2',
    note: 'Klausur'
  })
})
