import { expect, it } from 'vitest'
import { nextRefreshAt } from './autoRefresh'

it.each([
  ['a success', null, 120],
  ['a lost connection', 'network', 15],
  ['maintenance', 'unavailable', 15],
  ['a page nobody expected', 'unexpected', 120],
  ['a refused password', 'login', Infinity]
] as const)('waits after %s', (_name, failure, minutes) => {
  expect(nextRefreshAt(1_000, failure)).toBe(1_000 + minutes * 60_000)
})
