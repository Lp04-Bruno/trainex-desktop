import type { ExportFormat, Schedule } from '../../shared/api'
import { toLessons } from '../../shared/plan/lessons'
import { subjectAndRoom, type TrainexEvent } from '../../shared/plan/trainexEvent'
import type { SettingsService } from '../settings/SettingsService'
import type { CalendarStore, ImportedCalendar } from './CalendarStore'
import { withChanges } from './changes'
import { parseIcsToEvents } from './parseIcs'
import type { Plan, PlanStore } from './PlanStore'

const byStart = (a: TrainexEvent, b: TrainexEvent): number => a.start.localeCompare(b.start)

/** Puts the plan from TraiNex and the imported calendars together. */
export class ScheduleService {
  private imported = new Map<string, TrainexEvent[]>()

  constructor(
    private readonly planStore: PlanStore,
    private readonly calendarStore: CalendarStore,
    private readonly settings: Pick<SettingsService, 'current'>
  ) {}

  get current(): Schedule {
    return this.combine().schedule
  }

  /** As they were delivered, without what the app has found out about changes. */
  get events(): TrainexEvent[] {
    return this.combine().events
  }

  private combine(): { schedule: Schedule; events: TrainexEvent[] } {
    const { plan, unreadable } = this.readPlan()
    const planned = plan ? [...plan.earlier, ...plan.delivered] : []

    const calendars = this.calendarStore.read()
    const known = this.imported
    this.imported = new Map(calendars.map((one) => [one.id, known.get(one.id) ?? eventsOf(one)]))
    const { subjects } = this.settings.current
    const visible = calendars.filter((calendar) => !calendar.hidden)
    const [marked, ...added] = withoutDoubles([
      withChanges(planned, plan?.changed ?? []),
      ...visible.map(({ id }) => this.imported.get(id)!)
    ])

    return {
      schedule: {
        savedAt: plan?.savedAt ?? null,
        unreadable,
        subjects,
        lessons: toLessons([...marked, ...added.flat()].sort(byStart), subjects),
        calendars: calendars.map((calendar) => {
          const { id, name, importedAt, hidden } = calendar
          const count = toLessons(this.imported.get(id)!).length
          const own = added[visible.indexOf(calendar)]
          const doubles = own ? count - toLessons(own).length : 0
          return { id, name, importedAt, hidden, count, doubles }
        })
      },
      events: [...planned, ...added.flat()].sort(byStart)
    }
  }

  private readPlan(): { plan: Plan | null; unreadable: boolean } {
    try {
      return { plan: this.planStore.read(), unreadable: false }
    } catch {
      return { plan: null, unreadable: true }
    }
  }
}

function eventsOf({ id, name, icsText }: ImportedCalendar): TrainexEvent[] {
  try {
    return parseIcsToEvents(icsText).map((ev) => ({ ...ev, id: `${id} ${ev.id}`, calendar: name }))
  } catch {
    return []
  }
}

const keyOf = (ev: TrainexEvent, start: string, end: string): string =>
  JSON.stringify([subjectAndRoom(ev).subject, start, end])

export function withoutDoubles(calendars: TrainexEvent[][]): TrainexEvent[][] {
  const known = new Set<string>()
  return calendars.map((events) => {
    const added = events.filter((ev) => !known.has(keyOf(ev, ev.start, ev.end)))
    for (const ev of events) {
      known.add(keyOf(ev, ev.start, ev.end))
      if (typeof ev.change === 'object' && ev.change.start && ev.change.end) {
        known.add(keyOf(ev, ev.change.start, ev.change.end))
      }
    }
    return added
  })
}

function csvEscape(value: string): string {
  if (!/[",\n\r]/.test(value)) return value
  return `"${value.replace(/"/g, '""')}"`
}

export const exportText = (events: TrainexEvent[], format: ExportFormat): string =>
  format === 'json' ? JSON.stringify(events, null, 2) : eventsToCsv(events)

export function eventsToCsv(events: TrainexEvent[]): string {
  const header = ['start', 'end', 'summary', 'location', 'description', 'categories']
  const rows = events.map((ev) => {
    const categories = ev.categories?.join(', ') ?? ''
    return [ev.start, ev.end, ev.summary, ev.location ?? '', ev.description ?? '', categories].map(
      csvEscape
    )
  })
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n')
}
