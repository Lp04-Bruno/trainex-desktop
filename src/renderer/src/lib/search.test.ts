import { expect, it } from 'vitest'
import type { Lesson } from '../../../shared/plan/lessons'
import { groupByDay } from './schedule'
import { findLessons, markFound } from './search'

const lesson = (day: number, name: string, more: Partial<Lesson> = {}): Lesson =>
  ({
    id: `${name} ${day}`,
    name,
    subject: name,
    start: new Date(2027, 0, day, 8, 15).toISOString(),
    end: new Date(2027, 0, day, 9, 45).toISOString(),
    ...more
  }) as Lesson

it('finds subjects, own names, rooms and lecturers, what is ahead first', () => {
  const room = { number: 'SEM 2.04', building: 'Hauptgebäude' }
  const days = groupByDay([
    lesson(4, 'Mathe 2', { subject: 'Mathematik II' }),
    lesson(5, 'Übung', { room }),
    lesson(12, 'Mathe 2', { subject: 'Mathematik II', lecturer: 'Kim Müller' }),
    lesson(13, 'Recht', { room, note: 'Klausur' }),
    lesson(14, 'Statistik', { room: { number: 'SEM 1.12', building: null } })
  ])
  const find = (query: string): string[][] => {
    const { ahead, past } = findLessons(days, query, new Date(2027, 0, 8).getTime())
    return [ahead, past].map((lessons) => lessons.map(({ id }) => id))
  }
  expect(find('mathe')).toEqual([['Mathe 2 12'], ['Mathe 2 4']])
  expect(find('mathematik')).toEqual([['Mathe 2 12'], ['Mathe 2 4']])
  expect(find('sem 2')).toEqual([['Recht 13'], ['Übung 5']])
  expect(find('klausur recht')).toEqual([['Recht 13'], []])
  expect(find('MULLER')).toEqual([['Mathe 2 12'], []])
  expect(find('  ')).toEqual([[], []])
})

it('marks what was found, also without its accents', () => {
  expect(markFound('Kim Müller', 'mull i')).toEqual([
    { text: 'K', found: false },
    { text: 'i', found: true },
    { text: 'm ', found: false },
    { text: 'Müll', found: true },
    { text: 'er', found: false }
  ])
})
