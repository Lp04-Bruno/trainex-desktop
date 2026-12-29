import { useSyncExternalStore } from 'react'
import { create } from 'zustand'
import { hasSchedule, selectDay, useSchedule } from './schedule'
import { isSignedIn, useSettings } from './settings'
import { hideToast } from './toast'
import { isWaiting, useUpdate } from './update'

type View = 'planner' | 'settings'
/** What a small window shows. A wide one always has the day, next to its week or month. */
type Period = 'day' | 'week' | 'month'
export type SettingsArea = 'account' | 'general' | 'files' | 'data'

export const useView = create<{
  view: View
  period: Period
  area: SettingsArea
  /** The first steps stay open after the login, until the user goes on */
  inSetup: boolean
}>(() => ({
  view: 'planner',
  period: 'day',
  area: 'account',
  inSetup: false
}))

const wide = window.matchMedia('(min-width: 760px)')

function followWidth(onChange: () => void): () => void {
  wide.addEventListener('change', onChange)
  return () => wide.removeEventListener('change', onChange)
}

/** Whether day and week fit next to each other. */
export const isWide = (): boolean => wide.matches
export const useIsWide = (): boolean => useSyncExternalStore(followWidth, isWide)

const besideDay = (period: Period): Period => (period === 'day' ? 'week' : period)
/** The period that the title and the arrows are about. */
export const periodInTitle = (): Period => {
  const { period } = useView.getState()
  return isWide() ? besideDay(period) : period
}
export function usePeriodInTitle(): Period {
  const period = useView((s) => s.period)
  return useIsWide() ? besideDay(period) : period
}

export const showPeriod = (period: Period): void => useView.setState({ period })

export function openDay(dayKey: string): void {
  selectDay(dayKey)
  // In a wide window it is already there
  useView.setState((s) => ({ period: isWide() ? s.period : 'day', inSetup: false }))
}

export const startSetup = (): void => useView.setState({ inSetup: true })
export const leaveSetup = (): void => useView.setState({ inSetup: false })

/** Whether the first steps stand in place of the planner: there is neither a schedule nor a login. */
export const needsSetup = (): boolean =>
  useView.getState().inSetup ||
  (!hasSchedule(useSchedule.getState()) && !isSignedIn(useSettings.getState()))

export function useNeedsSetup(): boolean {
  const inSetup = useView((s) => s.inSetup)
  const scheduled = useSchedule(hasSchedule)
  const signedIn = useSettings(isSignedIn)
  return inSetup || (!scheduled && !signedIn)
}

/** Ends the first steps: everything in them can be changed here, even undone. */
export const openSettings = (): void => useView.setState({ view: 'settings', inSetup: false })
export const showArea = (area: SettingsArea): void => useView.setState({ area })

export function openAccount(): void {
  showArea('account')
  openSettings()
}

/** Leads to the newer version if there is one, that is what the mark on the button is about. */
export function openSettingsOrUpdate(): void {
  if (isWaiting(useUpdate.getState())) {
    showArea('general')
    // The message about it would cover the button there
    hideToast()
  }
  openSettings()
}

export const openPlanner = (): void => useView.setState({ view: 'planner' })
