import type { Schedule } from '../../shared/api'
import { toLessons } from '../../shared/plan/lessons'
import type { TrainexEvent } from '../../shared/plan/trainexEvent'
import type { CalendarStore, ImportedCalendar } from './CalendarStore'
import { withChanges } from './changes'
import { withoutDoubles } from './doubles'
import { parseIcsToEvents } from './parseIcs'
import type { Plan, PlanStore } from './PlanStore'

const byStart = (a: TrainexEvent, b: TrainexEvent): number => a.start.localeCompare(b.start)

/** Puts the plan from TraiNex and the imported calendars together. */
export class ScheduleService {
  private imported = new Map<string, TrainexEvent[]>()

  constructor(
    private readonly planStore: PlanStore,
    private readonly calendarStore: CalendarStore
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
    const visible = calendars.filter((calendar) => !calendar.hidden)
    const [marked, ...added] = withoutDoubles([
      withChanges(planned, plan?.changed ?? []),
      ...visible.map(({ id }) => this.imported.get(id)!)
    ])

    return {
      schedule: {
        savedAt: plan?.savedAt ?? null,
        unreadable,
        lessons: toLessons([...marked, ...added.flat()].sort(byStart)),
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
