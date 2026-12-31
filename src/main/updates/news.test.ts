import { expect, test } from 'vitest'
import changelog from '../../../CHANGELOG.md?raw'
import { newsBetween } from './news'

test('an update shows every version since the last one, newest first', () => {
  const news = newsBetween(changelog, '0.1.4', '1.0.1')
  expect(news.map(({ version }) => version)).toEqual(['1.0.1', '1.0.0'])
  expect(news[0]).toMatchObject({ day: '2026-12-30', intro: '' })
  expect(news[0].groups.map(({ title }) => title)).toEqual(['Neu', 'Geändert', 'Behoben'])
  expect(news[0].groups[0].items[0]).toBe('Neues App-Symbol')
  expect(news[1].intro).toContain('bleiben erhalten')

  expect(newsBetween(changelog, '1.0.1', '1.0.1')).toEqual([])
  expect(newsBetween(changelog, '1.0.1', '1.0.0')).toEqual([])
})

test('versions are compared as numbers', () => {
  const text = '## [1.10.0] - 2027-03-01\n\n### Neu\n\n- Zehn\n\n## [1.9.0] - 2027-02-01\n'
  expect(newsBetween(text, '1.9.0', '1.10.0').map(({ version }) => version)).toEqual(['1.10.0'])
})
