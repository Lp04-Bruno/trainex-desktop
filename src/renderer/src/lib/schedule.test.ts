import { expect, it } from 'vitest'
import type { Lesson } from '../../../shared/plan/lessons'
import { pauseBefore } from './schedule'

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
