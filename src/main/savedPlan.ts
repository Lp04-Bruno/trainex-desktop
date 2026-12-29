import fs from 'fs'
import { join } from 'path'
import { z } from 'zod'
import type { SavedSchedule } from '../shared/api'
import { findChanges, withChanges } from '../shared/changes'
import { keepEarlier } from '../shared/earlier'
import { parseIcsToEvents } from '../shared/parseIcs'
import type { TrainexEvent } from '../shared/trainexEvent'

const icsPath = (dir: string): string => join(dir, 'latest.ics')
/** Belongs to a schedule from TraiNex. An imported file has none and is not compared. */
const historyPath = (dir: string): string => join(dir, 'history.json')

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
/** earlier: lessons that TraiNex did not deliver this time, see earlier.ts */
const historySchema = z.object({
  login: text,
  month: text,
  changed: z.array(eventSchema),
  earlier: z.array(eventSchema)
})
type History = z.infer<typeof historySchema>

export function readPlan(dir: string): SavedSchedule | null {
  try {
    const savedAt = planSavedAt(dir)
    if (savedAt === null) return null
    const { changed = [], earlier = [] } = readHistory(dir) ?? {}
    return { icsText: fs.readFileSync(icsPath(dir), 'utf-8'), savedAt, changed, earlier }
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
  fs.rmSync(historyPath(dir), { force: true })
  fs.writeFileSync(icsPath(dir), icsText, 'utf-8')
}

/** Stores a schedule from TraiNex and tells how it differs from the one before. */
export function storePlan(dir: string, icsText: string, origin: Origin): Comparison {
  const { news, ...rest } = compareWithSaved(dir, icsText, origin)
  storeImport(dir, icsText)
  const history: History = { ...origin, ...rest }
  fs.writeFileSync(historyPath(dir), JSON.stringify(history), 'utf-8')
  return { news, ...rest }
}

export function deletePlan(dir: string): void {
  for (const file of [icsPath(dir), historyPath(dir)]) fs.rmSync(file, { force: true })
}

type Comparison = { changed: TrainexEvent[]; earlier: TrainexEvent[]; news: TrainexEvent[] }

function compareWithSaved(dir: string, icsText: string, { login, month }: Origin): Comparison {
  const known = readHistory(dir)
  if (known?.login !== login) return { changed: [], earlier: [], news: [] }
  try {
    const now = new Date()
    const saved = parseIcsToEvents(fs.readFileSync(icsPath(dir), 'utf-8'), now)
    const events = withChanges([...known.earlier, ...saved], known.changed)
    const after = { month, events: parseIcsToEvents(icsText, now) }
    return {
      ...findChanges({ month: known.month, events }, after, now),
      earlier: keepEarlier(events, after.events, now)
    }
  } catch {
    // One of them cannot be read. The page says so when it tries to show it.
    return { changed: [], earlier: [], news: [] }
  }
}

function readHistory(dir: string): History | null {
  try {
    return historySchema.parse(JSON.parse(fs.readFileSync(historyPath(dir), 'utf-8')))
  } catch {
    return null
  }
}
