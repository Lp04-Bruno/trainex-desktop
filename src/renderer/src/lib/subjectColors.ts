/** As many as there are .subject-… styles. */
const COLORS = 8

/** Colours by subject key, counted from 1. */
export type SubjectColors = Record<string, number>

/** Stands for the subject wherever colours are kept, so that no names are stored. */
export function subjectKey(subject: string): string {
  let h = 0
  for (const char of subject) h = (h * 31 + char.codePointAt(0)!) >>> 0
  return h.toString(36)
}

/**
 * Gives every subject a colour. Known ones keep theirs; a new one gets the colour that is not used
 * on its days yet, and of those the one that is used least.
 */
export function withColors(days: string[][], known: SubjectColors): SubjectColors {
  const colors = { ...known }
  const keysOfDays = days.map((subjects) => new Set(subjects.map(subjectKey)))
  const shown = new Set(keysOfDays.flatMap((keys) => [...keys]))

  for (const key of shown) {
    if (colors[key]) continue
    const cost = Array<number>(COLORS).fill(0)
    for (const other of shown) {
      if (!colors[other]) continue
      const sharedDays = keysOfDays.filter((keys) => keys.has(key) && keys.has(other)).length
      cost[colors[other] - 1] += 1 + sharedDays * 100
    }
    colors[key] = cost.indexOf(Math.min(...cost)) + 1
  }
  return colors
}
