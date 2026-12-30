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

type Comparison = { changed: TrainexEvent[]; earlier: TrainexEvent[]; news: TrainexEvent[] }
const NOTHING_KNOWN: Comparison = { changed: [], earlier: [], news: [] }

export class PlanStore {
  private readonly icsPath: string
  private readonly historyPath: string

  constructor(private readonly dir: string) {
    this.icsPath = join(dir, 'latest.ics')
    this.historyPath = join(dir, 'history.json')
  }

  get savedAt(): number | null {
    return fs.statSync(this.icsPath, { throwIfNoEntry: false })?.mtimeMs ?? null
  }

  read(): SavedSchedule | null {
    try {
      const { savedAt } = this
      if (savedAt === null) return null
      const { changed = [], earlier = [] } = this.readHistory() ?? {}
      return { icsText: fs.readFileSync(this.icsPath, 'utf-8'), savedAt, changed, earlier }
    } catch {
      return null
    }
  }

  write(icsText: string, login: string): Comparison {
    const month = dayKeyFromDate(new Date()).slice(0, 7)
    const known = this.readHistory()
    if (known?.login !== login) fs.rmSync(this.historyPath, { force: true })
    const { news, ...rest } =
      known?.login === login ? this.compareWithSaved(known, { month, icsText }) : NOTHING_KNOWN
    const history: History = { login, month, ...rest }
    fs.mkdirSync(this.dir, { recursive: true })
    replaceFile(this.icsPath, icsText)
    replaceFile(this.historyPath, JSON.stringify(history))
    return { news, ...rest }
  }

  delete(): void {
    for (const file of [this.icsPath, this.historyPath]) deleteFile(file)
  }

  private compareWithSaved(
    known: History,
    { month, icsText }: { month: string; icsText: string }
  ): Comparison {
    try {
      const now = new Date()
      const saved = parseIcsToEvents(fs.readFileSync(this.icsPath, 'utf-8'), now)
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

  private readHistory(): History | null {
    return readJson(this.historyPath, (saved) => historySchema.parse(saved))
  }
}
