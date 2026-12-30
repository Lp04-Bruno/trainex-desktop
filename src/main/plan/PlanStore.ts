import fs from 'fs'
import { join } from 'path'
import { z } from 'zod'
import { dayKeyFromDate } from '../../shared/date'
import type { TrainexEvent } from '../../shared/plan/trainexEvent'
import { deleteFile, readJson, replaceFile } from '../files'
import { findChanges, withChanges } from './changes'
import { keepEarlier } from './earlier'
import { parseIcsToEvents } from './parseIcs'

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

export type Plan = {
  savedAt: number
  delivered: TrainexEvent[]
  earlier: TrainexEvent[]
  changed: TrainexEvent[]
}

type Comparison = { changed: TrainexEvent[]; earlier: TrainexEvent[]; news: TrainexEvent[] }
const NOTHING_KNOWN: Comparison = { changed: [], earlier: [], news: [] }

export class PlanStore {
  private readonly icsPath: string
  private readonly historyPath: string
  private plan: Plan | null = null

  constructor(private readonly dir: string) {
    this.icsPath = join(dir, 'latest.ics')
    this.historyPath = join(dir, 'history.json')
  }

  get savedAt(): number | null {
    return fs.statSync(this.icsPath, { throwIfNoEntry: false })?.mtimeMs ?? null
  }

  /** Fails if the saved file is broken. */
  read(): Plan | null {
    const { savedAt } = this
    if (this.plan || savedAt === null) return this.plan
    const delivered = parseIcsToEvents(fs.readFileSync(this.icsPath, 'utf-8'))
    const { changed = [], earlier = [] } = this.readHistory() ?? {}
    this.plan = { savedAt, delivered, earlier, changed }
    return this.plan
  }

  write(icsText: string, delivered: TrainexEvent[], login: string): Comparison {
    const month = dayKeyFromDate(new Date()).slice(0, 7)
    const known = this.readHistory()
    if (known?.login !== login) fs.rmSync(this.historyPath, { force: true })
    const { news, ...rest } =
      known?.login === login ? this.compareWithSaved(known, { month, delivered }) : NOTHING_KNOWN
    const history: History = { login, month, ...rest }
    fs.mkdirSync(this.dir, { recursive: true })
    replaceFile(this.icsPath, icsText)
    this.plan = { savedAt: Date.now(), delivered, ...rest }
    replaceFile(this.historyPath, JSON.stringify(history))
    return { news, ...rest }
  }

  delete(): void {
    this.plan = null
    for (const file of [this.icsPath, this.historyPath]) deleteFile(file)
  }

  private compareWithSaved(
    known: History,
    { month, delivered }: { month: string; delivered: TrainexEvent[] }
  ): Comparison {
    try {
      const saved = this.read()
      if (!saved) return NOTHING_KNOWN
      const now = new Date()
      const events = withChanges([...known.earlier, ...saved.delivered], known.changed)
      return {
        ...findChanges({ month: known.month, events }, { month, events: delivered }, now),
        earlier: keepEarlier(events, delivered, now)
      }
    } catch {
      return NOTHING_KNOWN
    }
  }

  private readHistory(): History | null {
    return readJson(this.historyPath, (saved) => historySchema.parse(saved))
  }
}
