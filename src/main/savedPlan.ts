import fs from 'fs'
import { join } from 'path'
import { z } from 'zod'
import type { SavedSchedule } from '../shared/api'
import { findChanges, withChanges } from '../shared/changes'
import { parseIcsToEvents } from '../shared/parseIcs'
import type { TrainexEvent } from '../shared/trainexEvent'

const icsPath = (dir: string): string => join(dir, 'latest.ics')
/** Belongs to a schedule from TraiNex. An imported file has none and is not compared. */
const changesPath = (dir: string): string => join(dir, 'changes.json')

const text = z.string()
const eventSchema: z.ZodType<TrainexEvent> = z.object({
  id: text,
  summary: text,
  start: z.iso.datetime(),
  end: z.iso.datetime(),
  location: text.optional(),
  description: text.optional(),
  categories: z.array(text).optional(),
  cancelled: z.boolean().optional(),
  change: z
    .union([
      z.enum(['cancelled', 'added']),
      z.object({
        room: text.optional(),
        start: z.iso.datetime().optional(),
        end: z.iso.datetime().optional()
      })
    ])
    .optional()
})

/** login: a fingerprint, so that nobody's schedule is compared with that of somebody else */
type Origin = { login: string; month: string }
const changesSchema = z.object({ login: text, month: text, changed: z.array(eventSchema) })

export function readPlan(dir: string): SavedSchedule | null {
  try {
    const savedAt = planSavedAt(dir)
    if (savedAt === null) return null
    return {
      text: fs.readFileSync(icsPath(dir), 'utf-8'),
      savedAt,
      changed: readChanges(dir)?.changed ?? []
    }
  } catch {
    return null
  }
}

/** When the saved schedule was stored, in ms since 1970. */
export function planSavedAt(dir: string): number | null {
  return fs.statSync(icsPath(dir), { throwIfNoEntry: false })?.mtimeMs ?? null
}

export function storeImport(dir: string, icsText: string): void {
  fs.mkdirSync(dir, { recursive: true })
  fs.rmSync(changesPath(dir), { force: true })
  fs.writeFileSync(icsPath(dir), icsText, 'utf-8')
}

/** Stores a schedule from TraiNex and tells how it differs from the one before. */
export function storePlan(
  dir: string,
  icsText: string,
  origin: Origin
): { changed: TrainexEvent[]; news: TrainexEvent[] } {
  const result = compareWithSaved(dir, icsText, origin)
  storeImport(dir, icsText)
  fs.writeFileSync(
    changesPath(dir),
    JSON.stringify({ ...origin, changed: result.changed }),
    'utf-8'
  )
  return result
}

export function deletePlan(dir: string): void {
  for (const file of [icsPath(dir), changesPath(dir)]) fs.rmSync(file, { force: true })
}

function compareWithSaved(
  dir: string,
  icsText: string,
  { login, month }: Origin
): { changed: TrainexEvent[]; news: TrainexEvent[] } {
  const known = readChanges(dir)
  if (known?.login !== login) return { changed: [], news: [] }
  try {
    const now = new Date()
    const saved = parseIcsToEvents(fs.readFileSync(icsPath(dir), 'utf-8'), now)
    const before = { month: known.month, events: withChanges(saved, known.changed) }
    return findChanges(before, { month, events: parseIcsToEvents(icsText, now) }, now)
  } catch {
    // One of them cannot be read. The page says so when it tries to show it.
    return { changed: [], news: [] }
  }
}

function readChanges(dir: string): z.infer<typeof changesSchema> | null {
  try {
    return changesSchema.parse(JSON.parse(fs.readFileSync(changesPath(dir), 'utf-8')))
  } catch {
    return null
  }
}
