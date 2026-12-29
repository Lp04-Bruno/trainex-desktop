import { expect, it } from 'vitest'
import { keepEarlier } from './earlier'
import type { TrainexEvent } from './trainexEvent'

const lesson = (day: string, from = '08:15', to = '09:45'): TrainexEvent => ({
  id: day + from,
  summary: 'Recht',
  start: new Date(`${day}T${from}`).toISOString(),
  end: new Date(`${day}T${to}`).toISOString()
})
const kept = (saved: TrainexEvent[], month: string, delivered: TrainexEvent[]): string[] =>
  keepEarlier(saved, { month, events: delivered }, new Date('2027-02-10T12:00')).map((ev) => ev.id)

it('keeps earlier months for half a year, without doubling what is delivered', () => {
  const saved = ['2026-07-31', '2026-08-03', '2027-01-29', '2027-02-03', '2027-02-15']
  // The month from its first lesson on
  expect(
    kept(
      saved.map((day) => lesson(day)),
      '2027-02',
      [lesson('2027-02-01')]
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
  expect(kept(saved, '2027-02', [lesson('2027-02-10', '16:00', '17:30')])).toEqual([
    '2027-02-0308:15',
    '2027-02-1008:15'
  ])
})

it('keeps the lessons ahead if a later month is asked for', () => {
  expect(kept([lesson('2027-02-15')], '2027-03', [lesson('2027-03-01')])).toEqual([
    '2027-02-1508:15'
  ])
})
