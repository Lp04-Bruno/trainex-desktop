import { goRelativeDay, goRelativeMonth, goRelativeWeek, goToday } from './schedule'
import { isWide, needsSetup, periodInTitle, useView } from './view'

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
  // The button knows whether to load, to explain a problem or to wait
  r: () => document.getElementById(REFRESH_BUTTON)?.click()
}

/** The keys of the planner. Fields, open dialogs and shortcuts of Windows keep theirs. */
export function followKeys(): void {
  document.addEventListener('keydown', (event) => {
    const action = ACTIONS[event.key.toLowerCase()]
    if (!action || useView.getState().view !== 'planner' || needsSetup()) return
    // A choice moves with the arrow keys as well and has then taken the key already
    if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return
    if ((event.target as Element).closest('input, [role="dialog"]')) return

    event.preventDefault()
    action()
  })
}
