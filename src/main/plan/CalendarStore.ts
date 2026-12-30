import { randomUUID } from 'crypto'
import fs from 'fs'
import { basename, join } from 'path'
import { z } from 'zod'
import { deleteFile, readJson, replaceFile } from '../files'
import { decodeIcsText } from './icsEncoding'
import { parseIcsToEvents } from './parseIcs'

export type ImportedCalendar = {
  id: string
  name: string
  importedAt: number
  hidden: boolean
  icsText: string
}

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

  import(file: string): { ok: true; id: string } | { ok: false; error: string } {
    try {
      const icsText = decodeIcsText(fs.readFileSync(file))
      if (parseIcsToEvents(icsText).length === 0) {
        return { ok: false, error: 'Die Datei enthält keine Termine.' }
      }
      return { ok: true, id: this.add(basename(file).replace(/\.ics$/i, ''), icsText) }
    } catch {
      return { ok: false, error: 'Die Datei konnte nicht gelesen werden.' }
    }
  }

  add(name: string, icsText: string): string {
    const added = { id: randomUUID(), name, importedAt: Date.now(), hidden: false, icsText }
    this.write([...this.read().filter((calendar) => calendar.name !== name), added])
    return added.id
  }

  hide(id: string, hidden: boolean): void {
    this.write(
      this.read().map((calendar) => (calendar.id === id ? { ...calendar, hidden } : calendar))
    )
  }

  remove(id: string): void {
    this.write(this.read().filter((calendar) => calendar.id !== id))
  }

  delete(): void {
    deleteFile(this.path)
  }

  private write(calendars: ImportedCalendar[]): void {
    fs.mkdirSync(this.dir, { recursive: true })
    replaceFile(this.path, JSON.stringify(calendars))
  }
}
