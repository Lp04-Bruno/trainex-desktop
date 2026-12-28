import { expect, it } from 'vitest'
import { subjectKey, withColors } from './subjectColors'

const colorsOf = (subjects: string[], colors: Record<string, number>): number[] =>
  subjects.map((subject) => colors[subjectKey(subject)])

it('keeps the colour of a subject when the schedule changes', () => {
  const before = withColors([['Mathe', 'Recht'], ['Physik']], {})
  const after = withColors([['Chemie', 'Physik'], ['Recht']], before)

  expect(new Set(colorsOf(['Mathe', 'Recht', 'Physik'], before)).size).toBe(3)
  expect(colorsOf(['Recht', 'Physik'], after)).toEqual(colorsOf(['Recht', 'Physik'], before))
  expect(colorsOf(['Physik', 'Recht'], after)).not.toContain(colorsOf(['Chemie'], after)[0])
})

it('repeats a colour only between subjects that never share a day', () => {
  // One subject more than there are colours; I shares a day with everything but D
  const days = [
    ['A', 'B', 'C', 'D'],
    ['E', 'F', 'G', 'H'],
    ['I', 'A', 'B', 'C'],
    ['I', 'E', 'F', 'G', 'H']
  ]
  const colors = withColors(days, {})
  for (const day of days) expect(new Set(colorsOf(day, colors)).size).toBe(day.length)
})
