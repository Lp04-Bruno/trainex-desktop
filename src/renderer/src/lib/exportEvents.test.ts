import { expect, it } from 'vitest'
import { eventsToCsv } from './exportEvents'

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
