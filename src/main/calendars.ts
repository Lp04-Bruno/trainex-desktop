import { randomUUID } from 'crypto'
import fs from 'fs'
import { join } from 'path'
import { z } from 'zod'
import type { ImportedCalendar } from '../shared/api'

const calendarsPath = (dir: string): string => join(dir, 'calendars.json')

const calendarsSchema: z.ZodType<ImportedCalendar[]> = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    importedAt: z.number(),
    hidden: z.boolean(),
    icsText: z.string()
  })
)

/** The calendars imported from files. They stay as they are when TraiNex delivers a new schedule. */
export function readCalendars(dir: string): ImportedCalendar[] {
  try {
    return calendarsSchema.parse(JSON.parse(fs.readFileSync(calendarsPath(dir), 'utf-8')))
  } catch {
    return []
  }
}

/** A file of the same name takes the place of the one before. */
export function addCalendar(dir: string, name: string, icsText: string): ImportedCalendar[] {
  const added = { id: randomUUID(), name, importedAt: Date.now(), hidden: false, icsText }
  const others = readCalendars(dir).filter((calendar) => calendar.name !== name)
  return write(dir, [...others, added])
}

export function hideCalendar(dir: string, id: string, hidden: boolean): ImportedCalendar[] {
  return write(
    dir,
    readCalendars(dir).map((calendar) => (calendar.id === id ? { ...calendar, hidden } : calendar))
  )
}

export function removeCalendar(dir: string, id: string): ImportedCalendar[] {
  return write(
    dir,
    readCalendars(dir).filter((calendar) => calendar.id !== id)
  )
}

export function deleteCalendars(dir: string): void {
  fs.rmSync(calendarsPath(dir), { force: true })
}

function write(dir: string, calendars: ImportedCalendar[]): ImportedCalendar[] {
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(calendarsPath(dir), JSON.stringify(calendars), 'utf-8')
  return calendars
}
