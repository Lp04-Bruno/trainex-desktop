import { create } from 'zustand'
import { isDirty, useSettings } from './settings'
import { showToast } from './toast'

type View = 'planner' | 'settings'

export const useView = create<{ view: View }>(() => ({ view: 'planner' }))

export const openSettings = (): void => useView.setState({ view: 'settings' })

export function openPlanner(): void {
  if (isDirty(useSettings.getState())) {
    showToast('info', 'Bitte erst speichern oder Änderungen verwerfen.')
    return
  }
  useView.setState({ view: 'planner' })
}
