import { expect, it } from 'vitest'
import type { Task } from '../../../shared/api'
import type { Lesson } from '../../../shared/plan/lessons'
import { firstDayFor, lessonOf } from './tasks'

const at = (day: number, hour: number): number => new Date(2027, 0, day, hour, 15).getTime()
const lesson = (day: number, hour = 10, more: Partial<Lesson> = {}): Lesson =>
  ({
    id: `${day}-${hour}`,
    subject: 'Mathe',
    start: new Date(at(day, hour)).toISOString(),
    end: new Date(at(day, hour + 2)).toISOString(),
    ...more
  }) as Lesson
const notedIn = (noted: Lesson, lessons: Lesson[], nowMs: number): Task =>
  ({ subject: 'Mathe', from: firstDayFor(noted, lessons, nowMs), doneAt: null }) as Task

it('puts a task of this lesson to the next day with the subject, until it is ticked', () => {
  const lessons = [
    lesson(11),
    lesson(11, 13),
    lesson(12, 10, { subject: 'Recht' }),
    lesson(14),
    lesson(18)
  ]
  const task = notedIn(lessons[0], lessons, at(11, 11))
  const shownOn = (day: number, hour: number, doneAt: number | null = null): string | undefined =>
    lessonOf({ ...task, doneAt }, lessons, at(day, hour))?.id

  expect(shownOn(11, 11)).toBe('14-10')
  expect(shownOn(14, 11)).toBe('14-10')
  expect(shownOn(14, 13)).toBe('18-10')
  expect(shownOn(20, 10)).toBeUndefined()
  expect(shownOn(20, 10, at(13, 9))).toBe('14-10')
})

it('keeps a task for a lesson ahead with it when it is moved, and passes it on when it is cancelled', () => {
  const before = [lesson(11), lesson(14), lesson(18)]
  const task = notedIn(before[1], before, at(9, 8))
  const due = (lessons: Lesson[]): string | undefined => lessonOf(task, lessons, at(9, 8))?.id
  expect(due(before)).toBe('14-10')
  expect(due([lesson(11), lesson(13, 8), lesson(18)])).toBe('13-8')
  expect(due([lesson(11), lesson(14, 10, { cancelled: true }), lesson(18)])).toBe('18-10')
})
