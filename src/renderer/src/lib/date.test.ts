import { expect, it } from 'vitest'
import { addDays, dateFromDayKey, dayKeyFromDate, formatRelativeInGerman } from './date'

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
