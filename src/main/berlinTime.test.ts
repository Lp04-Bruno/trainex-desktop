import { expect, it } from 'vitest'
import { inBerlinAutoWindow } from './berlinTime'

it.each([
  ['winter, 05:59', '2026-12-19T04:59:00Z', false],
  ['winter, 06:00', '2026-12-19T05:00:00Z', true],
  ['summer, 06:00', '2026-07-01T04:00:00Z', true],
  ['winter, 20:59', '2026-12-19T19:59:00Z', true],
  ['winter, 21:00', '2026-12-19T20:00:00Z', false]
])('refreshes automatically only during the day: %s', (_name, iso, expected) => {
  expect(inBerlinAutoWindow(new Date(iso))).toBe(expected)
})
