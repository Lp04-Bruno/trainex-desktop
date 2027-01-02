import { expect, it } from 'vitest'
import type { Lesson } from '../../../shared/plan/lessons'
import { groupByDay, newChanges, pauseBefore } from './schedule'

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
