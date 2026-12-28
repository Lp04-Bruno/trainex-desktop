import type { ReactElement } from 'react'
import { usePeriod } from '../../stores/period'

/** In small windows the title bar has no room for it. */
export function PeriodHeading(): ReactElement | null {
  const period = usePeriod()
  return period && <h1 className="period-heading">{period.long}</h1>
}
