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
import { withChanges } from '../../../shared/changes'
import { parseIcsToEvents } from '../../../shared/parseIcs'
import { toLessons } from '../../../shared/lessons'
import { groupByDay, loadedRange, type DayBucket, type Range } from '../lib/schedule'
import { withColors, type SubjectColors } from '../lib/subjectColors'
import { formatTermineCount, type TrainexEvent } from '../../../shared/trainexEvent'
import { openingDayOf, weekOf } from '../lib/week'
import type { Schedule } from '../../../shared/api'
import { showToast } from './toast'

type Source = 'import' | 'cache' | 'sync' | 'reload' | 'auto'

type ScheduleState = {
  /** Every entry of TraiNex, as they are exported */
  events: TrainexEvent[]
  /** The same for reading: by day, double lessons joined, with what has changed */
  days: DayBucket[]
  /** The first and last day the schedule says something about, null without a schedule */
  loaded: Range | null
  colors: SubjectColors
  /** Where the shown schedule came from, null while there is none */
  source: Source | null
  savedAt: number | null
  selectedDayKey: string | null
}

export const useSchedule = create<ScheduleState>(() => ({
  events: [],
  days: [],
  loaded: null,
  colors: {},
  source: null,
  savedAt: null,
  selectedDayKey: null
}))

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

export const goToday = (): void => selectDay(dayKeyFromDate(new Date()))

/** "12 Termine", counted the way the planner shows them */
export function shownCount(): string {
  const { days } = useSchedule.getState()
  return formatTermineCount(days.reduce((sum, day) => sum + day.lessons.length, 0))
}

const COLORS_KEY = 'subject-colors'

/** Kept across refreshes and restarts, so that a subject never changes its colour. */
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

/** Shows a calendar. Throws if it cannot be read. */
export function showCalendar(
  { icsText, changed, earlier }: Schedule,
  source: Source,
  savedAt = Date.now()
): void {
  const events = [...earlier, ...parseIcsToEvents(icsText)]
  const days = groupByDay(toLessons(withChanges(events, changed)))
  // A refresh of the same schedule keeps the day the user is looking at
  const keepDay = source === 'sync' || source === 'reload' || source === 'auto'
  const todayKey = dayKeyFromDate(new Date())
  const after = days.map((day) => day.key)
  useSchedule.setState((s) => ({
    events,
    days,
    loaded: loadedRange(days, new Date(savedAt)),
    colors: rememberColors(days),
    source,
    savedAt,
    selectedDayKey:
      keepDay && s.selectedDayKey
        ? keepDayKey(s.selectedDayKey, { before: s.days.map((day) => day.key), after }, todayKey)
        : pickDayKey(after, todayKey)
  }))
}

export async function importFile(): Promise<void> {
  const icsText = await window.api.openIcsFile()
  if (!icsText) return
  try {
    showCalendar({ icsText, changed: [], earlier: [] }, 'import')
    showToast('success', `Importiert: ${shownCount()}.`)
  } catch (e) {
    console.error(e)
    showToast('error', 'Die ICS-Datei konnte nicht gelesen werden.')
  }
}

export async function exportEvents(format: 'json' | 'csv'): Promise<void> {
  const { events } = useSchedule.getState()
  const res = await window.api.exportFile({
    format,
    suggestedName: `trainex-events-${formatStamp(new Date())}.${format}`,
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
  useSchedule.setState({
    events: [],
    days: [],
    loaded: null,
    colors: {},
    source: null,
    savedAt: null,
    selectedDayKey: null
  })
  showToast('success', 'Stundenplan und Log gelöscht.')
}
