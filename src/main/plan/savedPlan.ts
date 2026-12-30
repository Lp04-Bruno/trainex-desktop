import fs from 'fs'
import { join } from 'path'
import { z } from 'zod'
import type { SavedSchedule } from '../../shared/api'
import { findChanges, withChanges } from '../../shared/plan/changes'
import { dayKeyFromDate } from '../../shared/date'
import { keepEarlier } from '../../shared/plan/earlier'
import { parseIcsToEvents } from '../../shared/plan/parseIcs'
import type { TrainexEvent } from '../../shared/plan/trainexEvent'
import { deleteFile, readJson, replaceFile } from '../files'

const icsPath = (dir: string): string => join(dir, 'latest.ics')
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

export function planSavedAt(dir: string): number | null {
  return fs.statSync(icsPath(dir), { throwIfNoEntry: false })?.mtimeMs ?? null
}

export function storePlan(dir: string, icsText: string, login: string): Comparison {
  const month = dayKeyFromDate(new Date()).slice(0, 7)
  const known = readHistory(dir)
  if (known?.login !== login) fs.rmSync(historyPath(dir), { force: true })
  const { news, ...rest } =
    known?.login === login ? compareWithSaved(dir, known, { month, icsText }) : NOTHING_KNOWN
  const history: History = { login, month, ...rest }
  fs.mkdirSync(dir, { recursive: true })
  replaceFile(icsPath(dir), icsText)
  replaceFile(historyPath(dir), JSON.stringify(history))
  return { news, ...rest }
}

export function deletePlan(dir: string): void {
  for (const file of [icsPath(dir), historyPath(dir)]) deleteFile(file)
}

type Comparison = { changed: TrainexEvent[]; earlier: TrainexEvent[]; news: TrainexEvent[] }
const NOTHING_KNOWN: Comparison = { changed: [], earlier: [], news: [] }

function compareWithSaved(
  dir: string,
  known: History,
  { month, icsText }: { month: string; icsText: string }
): Comparison {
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
    return NOTHING_KNOWN
  }
}

function readHistory(dir: string): History | null {
  return readJson(historyPath(dir), (saved) => historySchema.parse(saved))
}
