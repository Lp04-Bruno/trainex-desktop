import type { ReactElement } from 'react'
import { useSchedule } from '../../stores/schedule'
import { useIsWide, usePeriodInTitle } from '../../stores/view'
import { Agenda } from './Agenda'
import { LoginNotice } from './LoginNotice'
import { Month } from './Month'
import { NoSchedule } from './NoSchedule'
import { Week } from './Week'

/** The day on the left and its week or month on the right, in small windows only one of them. */
export function Planner(): ReactElement {
  const days = useSchedule((s) => s.days)
  const dayKey = useSchedule((s) => s.selectedDayKey)
  const period = usePeriodInTitle()
  const isWide = useIsWide()

  return (
    <main className="planner" aria-label="Stundenplan" tabIndex={-1}>
      <LoginNotice />
      {dayKey ? (
        <div className="planner__views">
          {(isWide || period === 'day') && (
            <Agenda
              dayKey={dayKey}
              lessons={days.find((day) => day.key === dayKey)?.lessons ?? []}
            />
          )}
          {period === 'week' && <Week days={days} dayKey={dayKey} />}
          {period === 'month' && <Month days={days} dayKey={dayKey} />}
        </div>
      ) : (
        <NoSchedule />
      )}
    </main>
  )
}
