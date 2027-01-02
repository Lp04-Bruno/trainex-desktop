import { expect, it } from 'vitest'
import type { Lesson } from '../../../shared/plan/lessons'
import { glanceAt, groupByDay, newChanges, nextExams, pauseBefore } from './schedule'

const lesson = (from: string, to: string): Lesson =>
  ({
    start: new Date(`2027-01-11T${from}`).toISOString(),
    end: new Date(`2027-01-11T${to}`).toISOString()
  }) as Lesson

it('mentions pauses from 30 minutes, but none while another lesson still runs', () => {
  const day = [
    lesson('08:15', '09:45'),
    lesson('10:00', '13:15'),
    lesson('10:00', '11:30'),
    lesson('13:00', '14:00'),
    lesson('14:30', '16:00')
  ]
  expect(day.map((_, i) => pauseBefore(day, i) / 60_000)).toEqual([0, 0, 0, 0, 30])
})

it('points out a change only when it comes in, not again with every later plan', () => {
  const law = { ...lesson('08:15', '09:45'), id: 'law', subject: 'Recht' }
  const maths = { ...lesson('10:00', '11:30'), id: 'maths', subject: 'Mathe' }
  const moved: Lesson = { ...law, change: { room: 'A1' } }
  const off: Lesson = { ...maths, cancelled: true, change: 'cancelled' }

  const [first, second, third] = [
    [law, maths],
    [moved, maths],
    [moved, off]
  ].map(groupByDay)
  expect(newChanges(first, second)).toEqual(['law'])
  expect(newChanges(second, third)).toEqual(['maths'])
  expect(newChanges(third, third)).toEqual([])
})

it('counts what is left of a subject until its exam', () => {
  const on = (day: number, subject: string, more: Partial<Lesson> = {}): Lesson =>
    ({
      subject,
      start: new Date(2027, 0, day, 8).toISOString(),
      end: new Date(2027, 0, day, 10).toISOString(),
      ...more
    }) as Lesson
  const exam = { note: 'Klausur' }
  const days = groupByDay([
    on(4, 'Mathe'),
    on(5, 'Recht', exam),
    on(11, 'Mathe'),
    on(12, 'Statistik'),
    on(13, 'Mathe', { cancelled: true }),
    on(14, 'Chemie', { ...exam, cancelled: true }),
    on(18, 'Mathe'),
    on(20, 'Mathe', exam),
    on(21, 'Mathe'),
    on(22, 'Mathe', { note: 'Nachklausur' })
  ])

  const found = nextExams(days, new Date(2027, 0, 5, 9).getTime())
  expect(found.map(({ exam, lessonsLeft }) => [exam.note, lessonsLeft])).toEqual([
    ['Klausur', 2],
    ['Nachklausur', 3]
  ])
})

it('shows at a glance what runs, or else what comes next', () => {
  const day = ['08:15', '10:15', '12:15', '14:15', '16:15', '18:15'].map((from) => ({
    ...lesson(from, from.replace(/15$/, '59')),
    subject: from,
    cancelled: from === '12:15'
  }))
  const at = (time: string): string[][] => {
    const { first, after } = glanceAt(groupByDay(day), Date.parse(`2027-01-11T${time}`))
    return [first, after].map((lessons) => lessons.map(({ subject }) => subject))
  }
  expect(at('08:30')).toEqual([['08:15'], ['10:15', '14:15', '16:15']])
  expect(at('09:30')).toEqual([['10:15'], ['14:15', '16:15', '18:15']])
  expect(at('19:30')).toEqual([[], []])
})
