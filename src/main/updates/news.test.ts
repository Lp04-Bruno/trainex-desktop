import { expect, it } from 'vitest'
import changelog from '../../../CHANGELOG.md?raw'
import { version } from '../../../package.json'
import { newsBetween } from './news'

it('has news to show for the current version', () => {
  const [news] = newsBetween(changelog, '1.0.0', version)
  expect(news.version).toBe(version)
  expect(news.groups.flatMap(({ items }) => items)).not.toEqual([])
})

it('shows every version since the last one, newest first', () => {
  const text = `# Changelog
## [1.10.0] - 2027-03-01\n\nEin Satz vorweg.\n\n### Neu\n\n- Zehn\n- Elf\n\n### Behoben\n\n- Zwölf
## [1.9.0] - 2027-02-01\n\n### Neu\n\n- Neun
## [1.8.0] - 2027-01-01\n\n### Neu\n\n- Acht`
  const nine = { version: '1.9.0', day: '2027-02-01', intro: '' }
  expect(newsBetween(text, '1.8.0', '1.10.0')).toEqual([
    {
      version: '1.10.0',
      day: '2027-03-01',
      intro: 'Ein Satz vorweg.',
      groups: [
        { title: 'Neu', items: ['Zehn', 'Elf'] },
        { title: 'Behoben', items: ['Zwölf'] }
      ]
    },
    { ...nine, groups: [{ title: 'Neu', items: ['Neun'] }] }
  ])
  expect(newsBetween(text, '1.8.0', '1.9.0').map((news) => news.version)).toEqual(['1.9.0'])
  expect(newsBetween(text, '1.10.0', '1.9.0')).toEqual([])
})
