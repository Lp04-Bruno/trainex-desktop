import { expect, it } from 'vitest'
import type { Lesson } from '../../shared/plan/lessons'
import type { Change } from '../../shared/plan/trainexEvent'
import { noticeFor } from './changeNotice'

const at = (time: string): string => new Date(`2027-01-11T${time}`).toISOString()
const lesson = (subject: string, change: Change): Lesson => ({
  id: subject,
  subject,
  name: subject,
  module: null,
  note: subject === 'Mathe' ? 'Klausur' : null,
  room: { number: 'SEM 1.15', building: null },
  lecturer: null,
  start: at('10:15'),
  end: at('11:45'),
  cancelled: change === 'cancelled',
  change,
  parts: []
})

it.each<[string, Change, string]>([
  ['Termin abgesagt', 'cancelled', '10:15 Uhr, SEM 1.15'],
  ['Raum geändert', { room: 'SEM 1.12' }, '10:15 Uhr, SEM 1.15 statt SEM 1.12'],
  ['Termin verschoben', { start: at('08:15'), end: at('09:45') }, '10:15 statt 08:15 Uhr, SEM 1.15']
])('tells everything about a single change: %s', (title, change, details) => {
  const body = `Recht\nMo., 11.01., ${details}`
  expect(noticeFor([lesson('Recht', change)])).toEqual({ title, body })
})

it('sums up many changes in as many lines as Windows shows', () => {
  const lessons = [
    lesson('Recht', 'cancelled'),
    lesson('Mathe', { room: 'SEM 1.12' }),
    lesson('Sport', 'added'),
    lesson('Statistik', 'cancelled'),
    lesson('Physik', 'cancelled')
  ]
  expect(noticeFor(lessons)).toEqual({
    title: '5 Änderungen in den nächsten 7 Tagen',
    body: [
      'Mo., 11.01.: Recht abgesagt',
      'Mo., 11.01.: Mathe, Klausur jetzt in SEM 1.15',
      'Mo., 11.01.: Sport neu um 10:15 Uhr',
      'und 2 weitere'
    ].join('\n')
  })
})
