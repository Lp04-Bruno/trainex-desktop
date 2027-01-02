import type { Lesson } from '../../../shared/plan/lessons'
import { stateOf, type DayBucket } from './schedule'

// Keeps the length, so that a place in the result is the same place in the text
const plain = (text: string): string =>
  text.normalize('NFC').replace(/[^]/g, (char) => char.normalize('NFD')[0].toLowerCase())

// "sem 2" means SEM 2.04, but not the 2 in SEM 1.12
const wordsOf = (query: string): RegExp[] =>
  plain(query)
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => new RegExp((/^\d/.test(word) ? '(?<!\\d)' : '') + RegExp.escape(word), 'g'))

/** What is still to come, the next one first, and what is over, the last one first. */
export function findLessons(
  days: DayBucket[],
  query: string,
  nowMs: number
): { ahead: Lesson[]; past: Lesson[] } {
  const words = wordsOf(query)
  if (words.length === 0) return { ahead: [], past: [] }
  const found = days
    .flatMap((day) => day.lessons)
    .filter(({ name, subject, module, note, room, lecturer }) => {
      const parts = [name, subject, module, note, room?.number, room?.building, lecturer]
      const text = plain(parts.filter(Boolean).join('\n'))
      return words.every((word) => text.search(word) >= 0)
    })
  const isPast = (lesson: Lesson): boolean => stateOf(lesson, nowMs) === 'past'
  return {
    ahead: found.filter((lesson) => !isPast(lesson)),
    past: found.filter(isPast).reverse()
  }
}

export function markFound(text: string, query: string): { text: string; found: boolean }[] {
  const hits = Array<boolean>(text.length).fill(false)
  for (const word of wordsOf(query)) {
    for (const { index, 0: hit } of plain(text).matchAll(word)) {
      hits.fill(true, index, index + hit.length)
    }
  }
  const pieces: { text: string; found: boolean }[] = []
  for (const [i, char] of [...text.normalize('NFC').split('').entries()]) {
    const last = pieces.at(-1)
    if (last && last.found === hits[i]) last.text += char
    else pieces.push({ text: char, found: hits[i] })
  }
  return pieces
}
