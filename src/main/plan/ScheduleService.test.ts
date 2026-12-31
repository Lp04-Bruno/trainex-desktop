import { expect, it } from 'vitest'
import type { TrainexEvent } from '../../shared/plan/trainexEvent'
import { eventsToCsv, withoutDoubles } from './ScheduleService'

const entry = (subject: string, hour: number, room = 'SEM 1.12'): TrainexEvent => ({
  id: `${subject}${hour}${room}`,
  summary: `${subject} - ${room} - phwt_trainex`,
  start: `2027-01-11T${hour}:00:00.000Z`,
  end: `2027-01-11T${hour + 1}:00:00.000Z`
})

it('leaves out lessons an older file has as well, also in the old room or at the old time', () => {
  const moved = entry('Mathe', 14)
  const plan = [
    entry('Recht', 10, 'SEM 2.04'),
    { ...moved, change: { start: entry('Mathe', 12).start, end: entry('Mathe', 12).end } }
  ]
  const file = [entry('Recht', 10), entry('Mathe', 12), entry('Sport', 12), entry('Recht', 16)]
  expect(withoutDoubles([plan, file])[1]).toEqual([entry('Sport', 12), entry('Recht', 16)])
})

it('keeps parallel groups of a subject in the same calendar', () => {
  const groups = [entry('Labor', 10, 'LAB 1'), entry('Labor', 10, 'LAB 2')]
  expect(withoutDoubles([groups])).toEqual([groups])
})

it('keeps every event in one CSV record, even with commas, quotes and line breaks', () => {
  const csv = eventsToCsv([
    {
      id: 'a',
      start: '2026-12-21T08:00:00.000Z',
      end: '2026-12-21T09:30:00.000Z',
      summary: 'Recht, Teil "A"',
      description: 'Zeile 1\nZeile 2'
    }
  ])
  expect(csv).toBe(
    'start,end,summary,location,description,categories\n' +
      '2026-12-21T08:00:00.000Z,2026-12-21T09:30:00.000Z,"Recht, Teil ""A""",,"Zeile 1\nZeile 2",'
  )
})
