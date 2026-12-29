import { useSyncExternalStore } from 'react'
import { create } from 'zustand'
import { selectDay } from './schedule'

type View = 'planner' | 'settings'
/** What a small window shows, a wide one shows both */
type Period = 'day' | 'week'
export type SettingsArea = 'account' | 'general' | 'files' | 'data'

export const useView = create<{ view: View; period: Period; area: SettingsArea }>(() => ({
  view: 'planner',
  period: 'day',
  area: 'account'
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
  showPeriod('day')
}

export const openSettings = (): void => useView.setState({ view: 'settings' })
export const showArea = (area: SettingsArea): void => useView.setState({ area })

export function openAccount(): void {
  showArea('account')
  openSettings()
}

export const openPlanner = (): void => useView.setState({ view: 'planner' })
