import { expect, it } from 'vitest'
import { dateFromDayKey } from '../../../shared/date'
import type { Lesson } from '../../../shared/lessons'
import { monthOf, shortNameOf } from './month'
import type { DayBucket } from './schedule'

const withLesson = (key: string): DayBucket => ({
  key,
  date: dateFromDayKey(key),
  lessons: [{ id: key } as Lesson]
})
const keys = (weeks: DayBucket[][]): string[] =>
  weeks.map((week) => `${week[0].key} ${week.length}`)

it('shows a month in full weeks, without a week that has only a free weekend of it', () => {
  // The 1st of August 2026 is a Saturday, the 31st a Monday
  expect(keys(monthOf([], '2026-08-12'))).toEqual([
    '2026-08-03 5',
    '2026-08-10 5',
    '2026-08-17 5',
    '2026-08-24 5',
    '2026-08-31 5'
  ])
})

it('makes room for a Saturday with lessons in every week, even if it is the first of the month', () => {
  const weeks = monthOf([withLesson('2026-08-01')], '2026-08-12')
  expect(keys(weeks)).toEqual([
    '2026-07-27 6',
    '2026-08-03 6',
    '2026-08-10 6',
    '2026-08-17 6',
    '2026-08-24 6',
    '2026-08-31 6'
  ])
  expect(weeks[0][5].lessons).toHaveLength(1)
})

it.each([
  ['Automatisierungstechnik I/Vorlesung', 'Automatisierungstechnik', 'I'],
  ['Mathematik 2', 'Mathematik', '2'],
  ['Programmierung in C/C++', 'Programmierung in C/C++', '']
])('keeps the number of %s apart', (subject, name, number) => {
  expect(shortNameOf(subject)).toEqual({ name, number })
})
