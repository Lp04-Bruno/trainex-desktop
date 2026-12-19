import { expect, it } from 'vitest'
import { berlinNowParts, inBerlinAutoWindow } from './berlinTime'

it('asks for the Berlin month, not the UTC month', () => {
  const parts = berlinNowParts(new Date('2026-12-31T23:30:00Z'))
  expect(parts).toMatchObject({ year: 2027, month: 1, day: 1 })
})

it.each([
  ['winter, 05:59', '2026-12-19T04:59:00Z', false],
  ['winter, 06:00', '2026-12-19T05:00:00Z', true],
  ['summer, 06:00', '2026-07-01T04:00:00Z', true],
  ['winter, 20:59', '2026-12-19T19:59:00Z', true],
  ['winter, 21:00', '2026-12-19T20:00:00Z', false]
])('refreshes automatically only during the day: %s', (_name, iso, expected) => {
  expect(inBerlinAutoWindow(new Date(iso))).toBe(expected)
})
