import { expect, it } from 'vitest'
import { decodeIcsText, parseIcsToEvents } from './parseIcs'

const calendar = (...events: string[][]): string =>
  [
    'BEGIN:VCALENDAR',
    ...events.flatMap((lines) => ['BEGIN:VEVENT', ...lines, 'END:VEVENT', '']),
    'END:VCALENDAR'
  ].join('\r\n')

const local = (...args: [number, number, number, number, number]): string =>
  new Date(...args).toISOString()

const math = ['SUMMARY:Mathematik', 'DTSTART:20261221T090000', 'DTEND:20261221T103000']
const weekly = ['UID:mathe', ...math, 'RRULE:FREQ=WEEKLY;COUNT=4']

it('reads events with folded lines and escapes, sorted by start', () => {
  const events = parseIcsToEvents(
    calendar(
      [
        ...math,
        'LOCATION:Raum 204',
        'CATEGORIES:Vorlesung,Pflicht',
        'DESCRIPTION:Raum A\\, Haus 2\\nBitte p',
        ' ünktlich'
      ],
      ['SUMMARY:Datenbanken', 'DTSTART:20261201T080000', 'DTEND:20261201T093000']
    )
  )
  expect(events.map((e) => e.summary)).toEqual(['Datenbanken', 'Mathematik'])
  expect(events[1]).toMatchObject({
    start: local(2026, 11, 21, 9, 0),
    end: local(2026, 11, 21, 10, 30),
    location: 'Raum 204',
    categories: ['Vorlesung', 'Pflicht'],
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

it('still reads the calendar when single lines are broken, and nothing from a login page', () => {
  const broken = calendar(['kaputte Zeile', ...math], ['SUMMARY:Ohne Beginn'])
  expect(parseIcsToEvents(broken).map((e) => e.summary)).toEqual(['Mathematik'])
  expect(parseIcsToEvents('<html><body>Login: Passwort</body></html>')).toEqual([])
})

it('keeps the description when the event has a reminder', () => {
  const reminder = ['BEGIN:VALARM', 'DESCRIPTION:Erinnerung', 'END:VALARM']
  const [event] = parseIcsToEvents(calendar([...math, 'DESCRIPTION:Kurs A', ...reminder]))
  expect(event.description).toBe('Kurs A')
})

it('expands a series with a skipped and a moved date', () => {
  const moved = [
    'UID:mathe',
    'SUMMARY:Mathematik',
    'RECURRENCE-ID:20270104T090000',
    'DTSTART:20270104T140000',
    'DTEND:20270104T153000',
    'LOCATION:Raum 9'
  ]
  const events = parseIcsToEvents(calendar([...weekly, 'EXDATE:20261228T090000'], moved))
  expect(events.map((e) => [e.start, e.location])).toEqual([
    [local(2026, 11, 21, 9, 0), undefined],
    [local(2027, 0, 4, 14, 0), 'Raum 9'],
    [local(2027, 0, 11, 9, 0), undefined]
  ])
})

it('ends a series without end after a good year', () => {
  const daily = [...math, 'RRULE:FREQ=DAILY']
  const events = parseIcsToEvents(calendar(daily), new Date(2026, 11, 21))
  expect(events.length).toBe(400)
})

it.each([
  ['named only', []],
  [
    'described in the file',
    [
      'BEGIN:VTIMEZONE',
      'TZID:America/New_York',
      'BEGIN:STANDARD',
      'DTSTART:19701101T020000',
      'TZOFFSETFROM:-0400',
      'TZOFFSETTO:-0500',
      'END:STANDARD',
      'END:VTIMEZONE'
    ]
  ]
])('respects a foreign time zone that is %s', (_name, timezone) => {
  const text = calendar(['SUMMARY:Gast', 'DTSTART;TZID=America/New_York:20261221T090000'])
  const [event] = parseIcsToEvents(
    text.replace('BEGIN:VCALENDAR', ['BEGIN:VCALENDAR', ...timezone].join('\r\n'))
  )
  expect(event.start).toBe('2026-12-21T14:00:00.000Z')
})

it('marks cancelled events', () => {
  const events = parseIcsToEvents(calendar(math, [...math, 'STATUS:CANCELLED']))
  expect(events.map((e) => e.cancelled)).toEqual([undefined, true])
})

it('gives identical events different ids that stay the same after a refresh', () => {
  const ids = (): string[] => parseIcsToEvents(calendar(math, math)).map((e) => e.id)
  expect(new Set(ids()).size).toBe(2)
  expect(ids()).toEqual(ids())
})

const text = 'SUMMARY:Prüfung Größe – Müller'
const marked = '\uFEFF' + text

it.each([
  ['UTF-8', Buffer.from(text)],
  ['UTF-8 with a mark', Buffer.from(marked)],
  ['Windows-1252', Buffer.from(text.replace('–', '\x96'), 'latin1')],
  ['UTF-16 LE', Buffer.from(marked, 'utf16le')],
  ['UTF-16 BE', Buffer.from(marked, 'utf16le').swap16()]
])('keeps umlauts from %s files', (_name, bytes) => {
  expect(decodeIcsText(bytes)).toBe(text)
})
