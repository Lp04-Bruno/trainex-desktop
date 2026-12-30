import { randomUUID } from 'crypto'
import fs from 'fs'
import { basename, join } from 'path'
import { z } from 'zod'
import type { ImportedCalendar, ImportOutcome } from '../../shared/api'
import { parseIcsToEvents } from '../../shared/plan/parseIcs'
import { deleteFile, readJson, replaceFile } from '../files'
import { decodeIcsText } from './icsEncoding'

const calendarsSchema: z.ZodType<ImportedCalendar[]> = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    importedAt: z.number(),
    hidden: z.boolean(),
    icsText: z.string()
  })
)

export class CalendarStore {
  private readonly path: string

  constructor(private readonly dir: string) {
    this.path = join(dir, 'calendars.json')
  }

  read(): ImportedCalendar[] {
    return readJson(this.path, (saved) => calendarsSchema.parse(saved)) ?? []
  }

  import(file: string): ImportOutcome {
    try {
      const icsText = decodeIcsText(fs.readFileSync(file))
      if (parseIcsToEvents(icsText).length === 0) {
        return { ok: false, canceled: false, error: 'Die Datei enthält keine Termine.' }
      }
      const calendars = this.add(basename(file).replace(/\.ics$/i, ''), icsText)
      return { ok: true, id: calendars[calendars.length - 1].id, calendars }
    } catch {
      return { ok: false, canceled: false, error: 'Die Datei konnte nicht gelesen werden.' }
    }
  }

  add(name: string, icsText: string): ImportedCalendar[] {
    const added = { id: randomUUID(), name, importedAt: Date.now(), hidden: false, icsText }
    return this.write([...this.read().filter((calendar) => calendar.name !== name), added])
  }

  hide(id: string, hidden: boolean): ImportedCalendar[] {
    return this.write(
      this.read().map((calendar) => (calendar.id === id ? { ...calendar, hidden } : calendar))
    )
  }

  remove(id: string): ImportedCalendar[] {
    return this.write(this.read().filter((calendar) => calendar.id !== id))
  }

  delete(): void {
    deleteFile(this.path)
  }

  private write(calendars: ImportedCalendar[]): ImportedCalendar[] {
    fs.mkdirSync(this.dir, { recursive: true })
    replaceFile(this.path, JSON.stringify(calendars))
    return calendars
  }
}
