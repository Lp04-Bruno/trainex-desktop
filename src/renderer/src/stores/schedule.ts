import { useState, type CSSProperties } from 'react'
import { create } from 'zustand'
import type { Calendar, ExportFormat, Schedule } from '../../../shared/api'
import {
  addDays,
  dateFromDayKey,
  dayKeyFromDate,
  keepDayKey,
  pickDayKey
} from '../../../shared/date'
import type { Lesson } from '../../../shared/plan/lessons'
import type { SubjectLook, Subjects } from '../../../shared/settings'
import { formatTermineCount } from '../../../shared/plan/trainexEvent'
import { monthKeyOf, monthOf } from '../lib/month'
import {
  groupByDay,
  isExamAhead,
  loadedRange,
  newChanges,
  type DayBucket,
  type Range
} from '../lib/schedule'
import { chosenColors, subjectKey, withColors, type SubjectColors } from '../lib/subjectColors'
import { openingDayOf, weekOf } from '../lib/week'
import { showToast } from './toast'

export const useClock = create<{ nowMs: number }>(() => ({ nowMs: Date.now() }))
export const useNow = (): number => useClock((s) => s.nowMs)

type ScheduleState = {
  savedAt: number | null
  calendars: Calendar[]
  subjects: Subjects
  days: DayBucket[]
  loaded: Range | null
  colors: SubjectColors
  selectedDayKey: string | null
  hurried: boolean
  highlighted: string[]
}

export const useSchedule = create<ScheduleState>(() => ({
  savedAt: null,
  calendars: [],
  subjects: {},
  days: [],
  loaded: null,
  colors: {},
  selectedDayKey: null,
  hurried: false,
  highlighted: []
}))

export const hasPlan = ({ savedAt }: ScheduleState): boolean => savedAt !== null

const isPlanned = ({ calendar }: Lesson): boolean => !calendar

export const hasSchedule = (s: ScheduleState): boolean => hasPlan(s) || s.calendars.length > 0

// As long as --move in tokens.css
const MOVE_MS = 250
let selectedAt = -MOVE_MS

export function selectDay(selectedDayKey: string): void {
  const now = performance.now()
  useSchedule.setState({ selectedDayKey, hurried: now - selectedAt < MOVE_MS })
  selectedAt = now
}

/**
 * The way a view slides in when it goes to another day, week or month. It has to be mounted anew for
 * that, with the same key. Whoever pages faster than it moves gets the next one at once.
 */
export function useSlide(key: string, kind = ''): string {
  const hurried = useSchedule((s) => s.hurried)
  const [shown, setShown] = useState({ key, kind, slide: '' })
  if (key === shown.key) return shown.slide

  const slide = key > shown.key ? 'slide-right' : 'slide-left'
  const next = { key, kind, slide: hurried || kind !== shown.kind ? '' : slide }
  setShown(next)
  return next.slide
}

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

export function planCount(): string {
  const lessons = useSchedule.getState().days.flatMap((day) => day.lessons)
  return formatTermineCount(lessons.filter(isPlanned).length)
}

const COLORS_KEY = 'subject-colors'

function rememberColors(days: DayBucket[], subjects: Subjects): SubjectColors {
  let known: SubjectColors = {}
  try {
    known = JSON.parse(window.localStorage.getItem(COLORS_KEY) ?? '{}')
  } catch {
    /* start over */
  }
  const chosen = chosenColors(subjects)
  const colors = withColors(
    days.map((day) => day.lessons.map((lesson) => lesson.subject)),
    { ...known, ...chosen }
  )
  // Without the chosen ones, so that a subject can get back the one it had
  window.localStorage.setItem(COLORS_KEY, JSON.stringify({ ...colors, ...known }))
  return colors
}

export const useHighlighted = ({ id }: Lesson): boolean =>
  useSchedule((s) => s.highlighted.includes(id))

let highlightTimer: number | undefined

export function highlight(ids: string[]): void {
  useSchedule.setState({ highlighted: ids })
  window.clearTimeout(highlightTimer)
  highlightTimer = window.setTimeout(() => useSchedule.setState({ highlighted: [] }), 2_000)
}

export function showSchedule({ savedAt, subjects, lessons, calendars }: Schedule): void {
  const days = groupByDay(lessons)
  const shown = useSchedule.getState()
  highlight(hasPlan(shown) ? newChanges(shown.days, days) : [])
  useSchedule.setState((s) => {
    const planDays = savedAt === null ? days : groupByDay(lessons.filter(isPlanned))
    const isEmpty = savedAt === null && calendars.every((calendar) => calendar.hidden)

    const todayKey = dayKeyFromDate(new Date())
    const after = days.map((day) => day.key)
    const before = s.days.map((day) => day.key)
    return {
      savedAt,
      calendars,
      subjects,
      days,
      loaded: isEmpty ? null : loadedRange(planDays, new Date(savedAt ?? Date.now())),
      colors: rememberColors(days, subjects),
      selectedDayKey: isEmpty
        ? null
        : s.selectedDayKey
          ? keepDayKey(s.selectedDayKey, { before, after }, todayKey)
          : pickDayKey(after, todayKey)
    }
  })
}

export async function importFile(): Promise<void> {
  const res = await window.api.importCalendar()
  if (!res.ok) {
    if (!res.canceled) showToast('error', res.error)
    return
  }
  showSchedule(res.schedule)
  const { name, count } = res.schedule.calendars.find((calendar) => calendar.id === res.id)!
  showToast('success', `„${name}“ importiert: ${formatTermineCount(count)}.`)
}

export const hideCalendar = async (id: string, hidden: boolean): Promise<void> =>
  showSchedule(await window.api.hideCalendar({ id, hidden }))

export async function removeCalendar({ id, name }: Calendar): Promise<void> {
  showSchedule(await window.api.removeCalendar(id))
  showToast('success', `„${name}“ entfernt.`)
}

export const changeSubject = async (subject: string, look: SubjectLook): Promise<void> =>
  showSchedule(await window.api.changeSubject({ subject, ...look }))

export async function exportSchedule(format: ExportFormat): Promise<void> {
  const res = await window.api.exportSchedule(format)
  if (res.ok) showToast('success', `Exportiert: ${res.path}`)
}

export async function deleteSchedule(): Promise<void> {
  const left = await window.api.deletePlan()
  if (!left) {
    showToast('error', 'Der Stundenplan konnte nicht gelöscht werden.')
    return
  }
  window.localStorage.removeItem(COLORS_KEY)
  showSchedule(left)
  showToast('success', 'Stundenplan und Log gelöscht.')
}

export function useLessonStyle(lesson: Lesson): CSSProperties {
  const color = useSchedule((s) => s.colors[subjectKey(lesson.subject)])
  if (isExamAhead(lesson, useNow())) {
    return {
      '--soft': `var(--subject-${color})`,
      '--ink': 'var(--page)',
      '--text': 'var(--page)',
      '--text-muted': 'var(--page)',
      '--changed': 'var(--page)'
    } as CSSProperties
  }
  return {
    '--ink': `var(--subject-${color})`,
    '--soft': `var(--subject-${color}-soft)`
  } as CSSProperties
}
