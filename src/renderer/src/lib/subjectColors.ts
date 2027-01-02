import type { Subjects } from '../../../shared/settings'

/** In the order of the --subject-… colours in tokens.css. */
export const COLOR_NAMES = ['Blau', 'Türkis', 'Pink', 'Gelb', 'Lila', 'Orange', 'Grün', 'Grau']

export type SubjectColors = Record<string, number>

export function subjectKey(subject: string): string {
  let h = 0
  for (const char of subject) h = (h * 31 + char.codePointAt(0)!) >>> 0
  return h.toString(36)
}

export function withColors(days: string[][], known: SubjectColors): SubjectColors {
  const colors = { ...known }
  const keysOfDays = days.map((subjects) => new Set(subjects.map(subjectKey)))
  const shown = new Set(keysOfDays.flatMap((keys) => [...keys]))

  for (const key of shown) {
    if (colors[key]) continue
    const cost = Array<number>(COLOR_NAMES.length).fill(0)
    for (const other of shown) {
      if (!colors[other]) continue
      const sharedDays = keysOfDays.filter((keys) => keys.has(key) && keys.has(other)).length
      cost[colors[other] - 1] += 1 + sharedDays * 100
    }
    colors[key] = cost.indexOf(Math.min(...cost)) + 1
  }
  return colors
}

export const chosenColors = (subjects: Subjects): SubjectColors =>
  Object.fromEntries(
    Object.entries(subjects).flatMap(([subject, { color }]) =>
      color ? [[subjectKey(subject), color]] : []
    )
  )
