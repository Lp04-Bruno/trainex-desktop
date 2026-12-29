export type TrainexEvent = {
  id: string
  summary: string
  start: string // ISO
  end: string // ISO
  location?: string
  description?: string
  categories?: string[]
  cancelled?: boolean
  /** Only on lessons ahead that differ from an earlier schedule, see changes.ts */
  change?: Change
  /** The name of the imported calendar it comes from, nothing for the schedule from TraiNex */
  calendar?: string
}

/** What happened to a lesson, or the room and time it had before. An empty room was none. */
export type Change = 'cancelled' | 'added' | { room?: string; start?: string; end?: string }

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

export function formatTermineCount(count: number): string {
  return count === 1 ? '1 Termin' : `${count} Termine`
}
