import { useSyncExternalStore } from 'react'
import { create } from 'zustand'
import { selectDay, useSchedule } from './schedule'
import { isSignedIn, useSettings } from './settings'

type View = 'planner' | 'settings'
/** What a small window shows, a wide one shows both */
type Period = 'day' | 'week'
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

export const showPeriod = (period: Period): void => useView.setState({ period })

export function openDay(dayKey: string): void {
  selectDay(dayKey)
  useView.setState({ period: 'day', inSetup: false })
}

export const startSetup = (): void => useView.setState({ inSetup: true })
export const leaveSetup = (): void => useView.setState({ inSetup: false })

/** Whether the first steps stand in place of the planner: there is neither a schedule nor a login. */
export const needsSetup = (): boolean =>
  useView.getState().inSetup ||
  (useSchedule.getState().source === null && !isSignedIn(useSettings.getState()))

export function useNeedsSetup(): boolean {
  const inSetup = useView((s) => s.inSetup)
  const hasSchedule = useSchedule((s) => s.source !== null)
  const signedIn = useSettings(isSignedIn)
  return inSetup || (!hasSchedule && !signedIn)
}

/** Ends the first steps: everything in them can be changed here, even undone. */
export const openSettings = (): void => useView.setState({ view: 'settings', inSetup: false })
export const showArea = (area: SettingsArea): void => useView.setState({ area })

export function openAccount(): void {
  showArea('account')
  openSettings()
}

export const openPlanner = (): void => useView.setState({ view: 'planner' })
