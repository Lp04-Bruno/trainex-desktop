import { randomUUID } from 'crypto'
import fs from 'fs'
import { join } from 'path'
import { z } from 'zod'
import type { ImportedCalendar } from '../../shared/api'
import { deleteFile, readJson, replaceFile } from '../files'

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

export function readCalendars(dir: string): ImportedCalendar[] {
  return readJson(calendarsPath(dir), (saved) => calendarsSchema.parse(saved)) ?? []
}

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
  deleteFile(calendarsPath(dir))
}

function write(dir: string, calendars: ImportedCalendar[]): ImportedCalendar[] {
  fs.mkdirSync(dir, { recursive: true })
  replaceFile(calendarsPath(dir), JSON.stringify(calendars))
  return calendars
}
