import { expect, it } from 'vitest'
import {
  addDays,
  dateFromDayKey,
  dayKeyFromDate,
  formatRelativeInGerman,
  formatAge,
  formatSavedAt,
  pickDayKey
} from './date'

const MIN = 60_000
const HOUR = 60 * MIN

// Used by the day arrows. Days around a clock change have 23 or 25 hours.
it.each([
  ['2026-12-31', 1, '2027-01-01'],
  ['2026-03-01', -1, '2026-02-28'],
  ['2026-03-29', 1, '2026-03-30'],
  ['2026-10-25', 1, '2026-10-26']
])('moves from %s by %i day to %s', (from, delta, expected) => {
  expect(dayKeyFromDate(addDays(dateFromDayKey(from), delta))).toBe(expected)
})

it.each([
  [0, 'jetzt'],
  [30_000, 'in 1 min'],
  [HOUR, 'in 1 h'],
  [HOUR + 5 * MIN, 'in 1 h 5 min'],
  [6 * HOUR + 5 * MIN, 'in 6 h'],
  [24 * HOUR, 'in 1 Tag'],
  [25 * HOUR, 'in 2 Tagen']
])('describes %i ms as "%s"', (ms, expected) => {
  expect(formatRelativeInGerman(ms)).toBe(expected)
})

// The day the app opens on
it.each([
  ['today when it has events', '2026-12-21', '2026-12-21'],
  ['the next day with events on a free day', '2026-12-19', '2026-12-21'],
  ['the last day once all events are over', '2026-12-31', '2026-12-22']
])('opens on %s', (_name, today, expected) => {
  expect(pickDayKey(['2026-12-22', '2026-12-18', '2026-12-21', '2026-12-21'], today)).toBe(expected)
})

it('names today and yesterday and gives older dates in full', () => {
  const now = new Date(2026, 11, 21, 9, 0)
  expect(formatSavedAt(new Date(2026, 11, 21, 8, 5).getTime(), now)).toBe('heute, 08:05')
  expect(formatSavedAt(new Date(2026, 11, 20, 23, 59).getTime(), now)).toBe('gestern, 23:59')
  expect(formatSavedAt(new Date(2026, 11, 19, 18, 5).getTime(), now)).toBe('Sa., 19.12., 18:05')

  const ages = [21, 20, 19].map((day) => formatAge(new Date(2026, 11, day, 18, 5).getTime(), now))
  expect(ages).toEqual([
    { long: '18:05', short: '18:05' },
    { long: 'gestern, 18:05', short: 'gestern' },
    { long: 'Sa., 19.12., 18:05', short: 'Sa., 19.12.' }
  ])
})
