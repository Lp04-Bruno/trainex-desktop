import { expect, it } from 'vitest'
import { parseIcsToEvents } from './parseIcs'

const calendar = (...events: string[][]): string =>
  [
    'BEGIN:VCALENDAR',
    ...events.flatMap((lines) => ['BEGIN:VEVENT', ...lines, 'END:VEVENT']),
    'END:VCALENDAR'
  ].join('\r\n')

it('reads events with folded lines and escapes, sorted by start', () => {
  const events = parseIcsToEvents(
    calendar(
      [
        'SUMMARY:Mathematik',
        'DTSTART:20261221T090000',
        'DTEND:20261221T103000',
        'LOCATION:Raum 204',
        'DESCRIPTION:Raum A\\, Haus 2\\nBitte p',
        ' ünktlich'
      ],
      ['SUMMARY:Datenbanken', 'DTSTART:20261201T080000', 'DTEND:20261201T093000']
    )
  )
  expect(events.map((e) => e.summary)).toEqual(['Datenbanken', 'Mathematik'])
  expect(events[1]).toMatchObject({
    start: new Date(2026, 11, 21, 9, 0).toISOString(),
    end: new Date(2026, 11, 21, 10, 30).toISOString(),
    location: 'Raum 204',
    description: 'Raum A, Haus 2\nBitte pünktlich'
  })
})

it('reads UTC times and durations', () => {
  const [event] = parseIcsToEvents(
    calendar(['SUMMARY:Klausur', 'DTSTART:20261221T120000Z', 'DURATION:PT1H30M'])
  )
  expect(event).toMatchObject({
    start: '2026-12-21T12:00:00.000Z',
    end: '2026-12-21T13:30:00.000Z'
  })
})
