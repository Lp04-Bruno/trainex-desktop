import { expect, it } from 'vitest'
import type { TrainexEvent } from '../../shared/plan/trainexEvent'
import { keepEarlier } from './earlier'

const lesson = (day: string, from = '08:15', to = '09:45'): TrainexEvent => ({
  id: day + from,
  summary: 'Recht',
  start: new Date(`${day}T${from}`).toISOString(),
  end: new Date(`${day}T${to}`).toISOString()
})
const kept = (saved: TrainexEvent[], delivered: TrainexEvent[]): string[] =>
  keepEarlier(saved, delivered, new Date('2027-02-10T12:00')).map((ev) => ev.id)

it('keeps lessons for half a year, without doubling what is delivered', () => {
  const saved = ['2026-07-31', '2026-08-03', '2027-01-29', '2027-02-03', '2027-02-15']
  const delivered = [lesson('2027-02-01')]
  expect(
    kept(
      saved.map((day) => lesson(day)),
      delivered
    )
  ).toEqual(['2026-08-0308:15', '2027-01-2908:15'])
})

it('keeps what is over if only lessons ahead are delivered, but none that was cancelled', () => {
  const saved = [
    lesson('2027-02-03'),
    lesson('2027-02-10'),
    lesson('2027-02-10', '14:00', '15:30'),
    lesson('2027-02-11')
  ]
  expect(kept(saved, [lesson('2027-02-10', '16:00', '17:30')])).toEqual([
    '2027-02-0308:15',
    '2027-02-1008:15'
  ])
})
