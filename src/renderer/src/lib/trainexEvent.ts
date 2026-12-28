import type { TrainexEvent } from './ics/parseIcs'

/** TraiNex packs subject and room into the title: "Mathematik II - SEM 2.04 (H3) - phwt_trainex". */
export function parseTrainexSummary(summary: string): { subject: string; room: string | null } {
  const parts = summary
    .split(' - ')
    .map((p) => p.trim())
    .filter(Boolean)
    .filter((p) => p.replace(/\s+/g, '').toLowerCase() !== 'phwt_trainex')

  if (parts.length === 0) return { subject: summary.trim(), room: null }
  const subject = parts[0] ?? summary.trim()
  const room = parts.length >= 2 ? (parts[1] ?? null) : null
  return { subject, room }
}

/** The lecturer stands in the description between "/" and "ab 08:15 Uhr". */
export function extractProfessor(description: string | undefined): string | null {
  if (!description) return null
  const flat = description.replace(/\s+/g, ' ').trim()

  const m = flat.match(/\/([^/]+?)\s+ab\s+\d{1,2}:\d{2}/i)
  if (m?.[1]) return m[1].trim()

  const beforeAb = flat.split(/\s+ab\s+\d{1,2}:\d{2}(?:\s+uhr)?/i)[0] ?? flat
  const slashIdx = beforeAb.lastIndexOf('/')
  if (slashIdx >= 0) {
    const candidate = beforeAb.slice(slashIdx + 1).trim()
    if (candidate && candidate.length <= 80) return candidate
  }

  return null
}

export function hasTrainexCheckNote(description: string | undefined): boolean {
  if (!description) return false
  return /Aktuelle\s+Termine\s+immer\s+im\s+TraiNex\s+prüfen\.?/i.test(description)
}

export function kindLabelFromEvent(ev: TrainexEvent): {
  noun: 'Termin' | 'Vorlesung'
  nextPrefix: string
} {
  const summary = (ev.summary ?? '').toLowerCase()
  const cats = (ev.categories ?? []).map((c) => c.toLowerCase())
  const isVorlesung =
    cats.some((c) => c.includes('vorlesung')) ||
    summary.includes('vorlesung') ||
    /\bvl\b/.test(summary)

  if (isVorlesung) return { noun: 'Vorlesung', nextPrefix: 'Nächste Vorlesung' }
  return { noun: 'Termin', nextPrefix: 'Nächster Termin' }
}

export function formatTermineCount(count: number): string {
  return count === 1 ? '1 Termin' : `${count} Termine`
}
