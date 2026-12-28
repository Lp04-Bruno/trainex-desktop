import { create } from 'zustand'
import {
  addDays,
  dateFromDayKey,
  dayKeyFromDate,
  dayKeyFromIso,
  formatStamp,
  pickDayKey
} from '../lib/date'
import { eventsToCsv } from '../lib/exportEvents'
import { parseIcsToEvents, type TrainexEvent } from '../lib/ics/parseIcs'
import { formatTermineCount } from '../lib/trainexEvent'
import { showToast } from './toast'

type Source = 'import' | 'cache' | 'sync' | 'reload' | 'auto'

type ScheduleState = {
  events: TrainexEvent[]
  /** Where the shown schedule came from, null while there is none */
  source: Source | null
  savedAt: number | null
  selectedDayKey: string | null
}

export const useSchedule = create<ScheduleState>(() => ({
  events: [],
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

export const goToday = (): void => selectDay(dayKeyFromDate(new Date()))

/** Shows a calendar. Throws if it cannot be read. */
export function showCalendar(icsText: string, source: Source, savedAt = Date.now()): void {
  const events = parseIcsToEvents(icsText)
  // A refresh of the same schedule keeps the day the user is looking at
  const keepDay = source === 'sync' || source === 'reload' || source === 'auto'
  const dayKey = pickDayKey(
    events.map((ev) => dayKeyFromIso(ev.start)),
    dayKeyFromDate(new Date())
  )
  useSchedule.setState((s) => ({
    events,
    source,
    savedAt,
    selectedDayKey: keepDay && s.selectedDayKey ? s.selectedDayKey : dayKey
  }))
}

export async function importFile(): Promise<void> {
  const icsText = await window.api.openIcsFile()
  if (!icsText) return
  try {
    showCalendar(icsText, 'import')
    showToast('success', `Importiert: ${formatTermineCount(useSchedule.getState().events.length)}.`)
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
  useSchedule.setState({ events: [], source: null, savedAt: null, selectedDayKey: null })
  showToast('success', 'Stundenplan und Log gelöscht.')
}
