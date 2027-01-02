import { goRelativeDay, goRelativeMonth, goRelativeWeek, goToday } from './schedule'
import { hideToast } from './toast'
import { isWide, needsSetup, openSearch, periodInTitle, useView } from './view'

export const REFRESH_BUTTON = 'refresh'

function browse(delta: number): void {
  const period = periodInTitle()
  if (isWide() || period === 'day') goRelativeDay(delta)
  else if (period === 'week') goRelativeWeek(delta)
  else goRelativeMonth(delta)
}

const ACTIONS: Record<string, () => void> = {
  arrowleft: () => browse(-1),
  arrowright: () => browse(1),
  t: goToday,
  r: () => document.getElementById(REFRESH_BUTTON)?.click()
}

export function followKeys(): void {
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !event.defaultPrevented) return hideToast()

    if (event.ctrlKey && !event.altKey && event.key.toLowerCase() === 'f') {
      event.preventDefault()
      if (!document.querySelector('[role="dialog"]')) openSearch()
      return
    }

    const action = ACTIONS[event.key.toLowerCase()]
    if (!action || useView.getState().view !== 'planner' || needsSetup()) return
    if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return
    if ((event.target as Element).closest('input, [role="dialog"]')) return

    event.preventDefault()
    action()
  })
}
