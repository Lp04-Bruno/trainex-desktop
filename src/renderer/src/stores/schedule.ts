import { create } from 'zustand'
import {
  addDays,
  dateFromDayKey,
  dayKeyFromDate,
  formatStamp,
  keepDayKey,
  pickDayKey
} from '../../../shared/date'
import { eventsToCsv } from '../lib/exportEvents'
import { withChanges } from '../../../shared/plan/changes'
import { parseIcsToEvents } from '../../../shared/plan/parseIcs'
import { toLessons } from '../../../shared/plan/lessons'
import { groupByDay, loadedRange, type DayBucket, type Range } from '../lib/schedule'
import { withColors, type SubjectColors } from '../lib/subjectColors'
import { withoutDoubles } from '../lib/calendars'
import { formatTermineCount, type TrainexEvent } from '../../../shared/plan/trainexEvent'
import { monthKeyOf, monthOf } from '../lib/month'
import { openingDayOf, weekOf } from '../lib/week'
import type { ImportedCalendar, Schedule } from '../../../shared/api'
import { showToast } from './toast'

type Plan = { events: TrainexEvent[]; marked: TrainexEvent[] }

export type Calendar = Omit<ImportedCalendar, 'icsText'> & {
  events: TrainexEvent[]
  count: number
  doubles: number
}

type ScheduleState = {
  plan: Plan | null
  savedAt: number | null
  calendars: Calendar[]
  events: TrainexEvent[]
  days: DayBucket[]
  loaded: Range | null
  colors: SubjectColors
  selectedDayKey: string | null
}

export const useSchedule = create<ScheduleState>(() => ({
  plan: null,
  savedAt: null,
  calendars: [],
  events: [],
  days: [],
  loaded: null,
  colors: {},
  selectedDayKey: null
}))

export const hasSchedule = ({ plan, calendars }: ScheduleState): boolean =>
  plan !== null || calendars.length > 0

export const selectDay = (selectedDayKey: string): void => useSchedule.setState({ selectedDayKey })

export function goRelativeDay(delta: number): void {
  const { selectedDayKey } = useSchedule.getState()
  if (!selectedDayKey) return
  selectDay(dayKeyFromDate(addDays(dateFromDayKey(selectedDayKey), delta)))
}

export function goRelativeWeek(delta: number): void {
  const { days, selectedDayKey } = useSchedule.getState()
  if (!selectedDayKey) return
  const sameWeekday = addDays(dateFromDayKey(selectedDayKey), 7 * delta)
  const week = weekOf(days, dayKeyFromDate(sameWeekday))
  selectDay(openingDayOf(week, dayKeyFromDate(new Date())))
}

export function goRelativeMonth(delta: number): void {
  const { days, selectedDayKey } = useSchedule.getState()
  if (!selectedDayKey) return
  const day = dateFromDayKey(selectedDayKey)
  const first = dayKeyFromDate(new Date(day.getFullYear(), day.getMonth() + delta, 1))
  const own = monthOf(days, first)
    .flat()
    .filter((shown) => monthKeyOf(shown.key) === monthKeyOf(first))
  selectDay(openingDayOf(own, dayKeyFromDate(new Date())))
}

export const goToday = (): void => selectDay(dayKeyFromDate(new Date()))

export const planCount = (): string =>
  formatTermineCount(toLessons(useSchedule.getState().plan?.marked ?? []).length)

const COLORS_KEY = 'subject-colors'

function rememberColors(days: DayBucket[]): SubjectColors {
  let known: SubjectColors = {}
  try {
    known = JSON.parse(window.localStorage.getItem(COLORS_KEY) ?? '{}')
  } catch {
    /* start over */
  }
  const colors = withColors(
    days.map((day) => day.lessons.map((lesson) => lesson.subject)),
    known
  )
  window.localStorage.setItem(COLORS_KEY, JSON.stringify(colors))
  return colors
}

const byStart = (a: TrainexEvent, b: TrainexEvent): number => a.start.localeCompare(b.start)

function show(change: Partial<Pick<ScheduleState, 'plan' | 'savedAt' | 'calendars'>>): void {
  useSchedule.setState((s) => {
    const { plan, savedAt, calendars } = { ...s, ...change }
    const visible = calendars.filter((calendar) => !calendar.hidden)
    const [marked, ...added] = withoutDoubles([
      plan?.marked ?? [],
      ...visible.map((calendar) => calendar.events)
    ])
    const days = groupByDay(toLessons([...marked, ...added.flat()].sort(byStart)))
    const planDays = plan ? groupByDay(toLessons(marked)) : days
    const isEmpty = !plan && visible.length === 0

    const todayKey = dayKeyFromDate(new Date())
    const after = days.map((day) => day.key)
    const before = s.days.map((day) => day.key)
    return {
      plan,
      savedAt,
      calendars: calendars.map((calendar) => {
        const own = added[visible.indexOf(calendar)]
        return { ...calendar, doubles: own ? calendar.count - toLessons(own).length : 0 }
      }),
      events: [...(plan?.events ?? []), ...added.flat()].sort(byStart),
      days,
      loaded: isEmpty ? null : loadedRange(planDays, new Date(savedAt ?? Date.now())),
      colors: rememberColors(days),
      selectedDayKey: isEmpty
        ? null
        : s.selectedDayKey
          ? keepDayKey(s.selectedDayKey, { before, after }, todayKey)
          : pickDayKey(after, todayKey)
    }
  })
}

export function showPlan({ icsText, changed, earlier }: Schedule, savedAt = Date.now()): void {
  const events = [...earlier, ...parseIcsToEvents(icsText)]
  show({ plan: { events, marked: withChanges(events, changed) }, savedAt })
}

export function showCalendars(calendars: ImportedCalendar[]): void {
  show({
    calendars: calendars.map(({ icsText, ...calendar }) => {
      const events = parseIcsToEvents(icsText).map((ev) => ({
        ...ev,
        id: `${calendar.id} ${ev.id}`,
        calendar: calendar.name
      }))
      return { ...calendar, events, count: toLessons(events).length, doubles: 0 }
    })
  })
}

export async function importFile(): Promise<void> {
  const res = await window.api.importCalendar()
  if (!res.ok) {
    if (!res.canceled) showToast('error', res.error)
    return
  }
  showCalendars(res.calendars)
  const { calendars } = useSchedule.getState()
  const { name, count } = calendars.find((calendar) => calendar.id === res.id)!
  showToast('success', `„${name}“ importiert: ${formatTermineCount(count)}.`)
}

export const hideCalendar = async (id: string, hidden: boolean): Promise<void> =>
  showCalendars(await window.api.hideCalendar({ id, hidden }))

export async function removeCalendar({ id, name }: Calendar): Promise<void> {
  showCalendars(await window.api.removeCalendar(id))
  showToast('success', `„${name}“ entfernt.`)
}

export async function exportEvents(format: 'json' | 'csv'): Promise<void> {
  const { events } = useSchedule.getState()
  const res = await window.api.exportFile({
    format,
    suggestedName: `trainex-termine-${formatStamp(new Date())}.${format}`,
    content: format === 'json' ? JSON.stringify(events, null, 2) : eventsToCsv(events)
  })
  if (res.ok) showToast('success', `Exportiert: ${res.path}`)
}

export async function deleteSchedule(): Promise<void> {
  if (!(await window.api.clearCache())) {
    showToast('error', 'Der Stundenplan konnte nicht gelöscht werden.')
    return
  }
  window.localStorage.removeItem(COLORS_KEY)
  show({ plan: null, savedAt: null })
  showToast('success', 'Stundenplan und Log gelöscht.')
}
