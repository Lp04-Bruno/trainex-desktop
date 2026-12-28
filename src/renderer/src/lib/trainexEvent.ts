import type { TrainexEvent } from './ics/parseIcs'

export type Room = { number: string; building: string | null }

/**
 * TraiNex packs subject and room into the title: "Mathematik II - SEM 2.04 (H3) - phwt_trainex".
 * The location repeats the room in front of the address of the PHWT: "SEM 2.04 (H3) - Private …".
 */
export function subjectAndRoom(ev: Pick<TrainexEvent, 'summary' | 'location'>): {
  subject: string
  room: Room | null
} {
  const parts = ev.summary
    .split(' - ')
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter((part) => part && !/^phwt_trainex$/i.test(part))

  // Without a room only the address is left: "- Private …"
  const place = ev.location && ` ${ev.location}`.split(' - ')[0].replace(/\s+/g, ' ').trim()
  const last = parts.length > 1 ? parts[parts.length - 1] : undefined
  const roomInTitle = last !== undefined && (ev.location === undefined || last === place)
  const subject = (roomInTitle ? parts.slice(0, -1) : parts).join(' - ')

  return {
    subject: subject || ev.summary.trim(),
    room: toRoom(roomInTitle ? last : place)
  }
}

/** "SEM 1.12 (Hauptgebäude)" */
function toRoom(text: string | undefined): Room | null {
  if (!text) return null
  const [, number, building] = text.match(/^(.+?) ?\(([^()]+)\)$/) ?? []
  return number ? { number, building } : { number: text, building: null }
}

/** The lecturer stands in the description between "/" and "ab 08:15 Uhr". */
export function lecturerOf(description: string | undefined): string | null {
  const flat = description?.replace(/\s+/g, ' ')
  return flat?.match(/\/([^/]+?) ab \d{1,2}:\d{2}/i)?.[1].trim() || null
}

export function hasTrainexCheckNote(description: string | undefined): boolean {
  if (!description) return false
  return /Aktuelle\s+Termine\s+immer\s+im\s+TraiNex\s+prüfen\.?/i.test(description)
}

export function kindLabelFromEvent(ev: Pick<TrainexEvent, 'summary' | 'categories'>): {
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
