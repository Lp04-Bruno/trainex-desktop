import { useSyncExternalStore, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import { create } from 'zustand'
import type { Opening } from '../../../shared/api'
import { dayKeyFromIso } from '../../../shared/date'
import type { Lesson } from '../../../shared/plan/lessons'
import { hasSchedule, highlight, selectDay, useSchedule } from './schedule'
import { isSignedIn, useSettings } from './settings'
import { hideToast } from './toast'
import { isWaiting, useUpdate } from './update'

type View = 'planner' | 'settings'
type Period = 'day' | 'week' | 'month'
export type SettingsArea = 'account' | 'general' | 'notices' | 'files' | 'data' | 'about'

const PERIOD_KEY = 'period'

function lastPeriod(): Period {
  const saved = window.localStorage.getItem(PERIOD_KEY)
  return saved === 'week' || saved === 'month' ? saved : 'day'
}

export type Editing = { subject: string; from: HTMLElement; place: DOMRect }

export const useView = create<{
  view: View
  period: Period
  area: SettingsArea
  inSetup: boolean
  marked: string | null
  editing: Editing | null
  searching: boolean
}>(() => ({
  view: 'planner',
  period: lastPeriod(),
  area: 'account',
  inSetup: false,
  marked: null,
  editing: null,
  searching: false
}))

export function editSubject(event: MouseEvent<HTMLElement>, { subject }: Lesson): void {
  event.preventDefault()
  const from = event.currentTarget
  useView.setState({ editing: { subject, from, place: from.getBoundingClientRect() } })
}

const wide = window.matchMedia('(min-width: 760px)')

function followWidth(onChange: () => void): () => void {
  wide.addEventListener('change', onChange)
  return () => wide.removeEventListener('change', onChange)
}

export const isWide = (): boolean => wide.matches
export const useIsWide = (): boolean => useSyncExternalStore(followWidth, isWide)

const besideDay = (period: Period): Period => (period === 'day' ? 'week' : period)
export const periodInTitle = (): Period => {
  const { period } = useView.getState()
  return isWide() ? besideDay(period) : period
}
export function usePeriodInTitle(): Period {
  const period = useView((s) => s.period)
  return useIsWide() ? besideDay(period) : period
}

let running: ViewTransition | null = null

function switchTo(period: Period, change: () => void): void {
  // The change waits for the next frame, which never comes if the window closes right now
  window.localStorage.setItem(PERIOD_KEY, period)
  if (running) {
    running.skipTransition()
    void running.updateCallbackDone.then(change)
    return
  }
  const shown = isWide() ? besideDay(period) : period
  const isStill = document.documentElement.classList.contains('no-animations')
  if (shown === periodInTitle() || isStill || !document.querySelector('main')) return change()

  running = document.startViewTransition(() => flushSync(change))
  running.ready.catch(() => {})
  void running.finished.finally(() => (running = null))
}

export const showPeriod = (period: Period): void =>
  switchTo(period, () => useView.setState({ period }))

export function openDay(dayKey: string): void {
  const period = isWide() ? useView.getState().period : 'day'
  switchTo(period, () => {
    selectDay(dayKey)
    useView.setState({ period, inSetup: false })
  })
}

export function startWith(opening: Opening | null): void {
  if (!opening || !useSchedule.getState().selectedDayKey) return
  if (opening.fromNotice) openDay(opening.dayKey)
  else selectDay(opening.dayKey)
}

let markTimer: number | undefined

function mark(lessonId: string | null): void {
  useView.setState({ marked: lessonId })
  window.clearTimeout(markTimer)
  markTimer = window.setTimeout(() => useView.setState({ marked: null }), 2_000)
}

export function openWeek(dayKey: string, lessonId?: string): void {
  const day = useSchedule.getState().days.find(({ key }) => key === dayKey)
  switchTo('week', () => {
    selectDay(dayKey)
    useView.setState({ period: 'week' })
    mark(lessonId ?? day?.lessons[0]?.id ?? null)
  })
}

export function openLesson({ id, start }: Lesson): void {
  openPlanner()
  openDay(dayKeyFromIso(start))
  mark(id)
  highlight([id])
}

export function openSearch(): void {
  if (useSchedule.getState().selectedDayKey) useView.setState({ searching: true, inSetup: false })
}

export const startSetup = (): void => useView.setState({ inSetup: true })
export const leaveSetup = (): void => useView.setState({ inSetup: false })

export const needsSetup = (): boolean =>
  useView.getState().inSetup ||
  (!hasSchedule(useSchedule.getState()) && !isSignedIn(useSettings.getState()))

export function useNeedsSetup(): boolean {
  const inSetup = useView((s) => s.inSetup)
  const scheduled = useSchedule(hasSchedule)
  const signedIn = useSettings(isSignedIn)
  return inSetup || (!scheduled && !signedIn)
}

export const openSettings = (): void => useView.setState({ view: 'settings', inSetup: false })
export const showArea = (area: SettingsArea): void => useView.setState({ area })

export function openAccount(): void {
  showArea('account')
  openSettings()
}

export function openSettingsOrUpdate(): void {
  if (isWaiting(useUpdate.getState())) {
    showArea('about')
    hideToast()
  }
  openSettings()
}

export const openPlanner = (): void => useView.setState({ view: 'planner' })
