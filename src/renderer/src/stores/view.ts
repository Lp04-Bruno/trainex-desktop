import { useSyncExternalStore } from 'react'
import { create } from 'zustand'
import { selectDay } from './schedule'
import { isDirty, useSettings } from './settings'
import { showToast } from './toast'

type View = 'planner' | 'settings'
/** What a small window shows, a wide one shows both */
type Period = 'day' | 'week'

export const useView = create<{ view: View; period: Period }>(() => ({
  view: 'planner',
  period: 'day'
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

export function openPlanner(): void {
  if (isDirty(useSettings.getState())) {
    showToast('info', 'Bitte erst speichern oder Änderungen verwerfen.')
    return
  }
  useView.setState({ view: 'planner' })
}
