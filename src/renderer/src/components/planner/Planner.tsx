import { useRef, type MouseEvent, type ReactElement } from 'react'
import { useSchedule } from '../../stores/schedule'
import { openWeek, useIsWide, usePeriodInTitle } from '../../stores/view'
import { Agenda } from './Agenda'
import { LoginNotice } from './LoginNotice'
import { Month } from './Month'
import { NoSchedule } from './NoSchedule'
import { Week } from './Week'

type DayAndLesson = Parameters<typeof openWeek>

function clickedInMonth(target: Element): DayAndLesson | null {
  const dayKey = target.closest<HTMLElement>('.month__day')?.dataset.day
  if (!dayKey) return null
  return [dayKey, target.closest<HTMLElement>('.month__lesson')?.dataset.lesson]
}

export function Planner(): ReactElement {
  const days = useSchedule((s) => s.days)
  const dayKey = useSchedule((s) => s.selectedDayKey)
  const period = usePeriodInTitle()
  const isWide = useIsWide()

  const firstClick = useRef<DayAndLesson | null>(null)
  const rememberFirst = ({ detail, target }: MouseEvent): void => {
    if (detail === 1) firstClick.current = clickedInMonth(target as Element)
  }

  return (
    <main className="planner" aria-label="Stundenplan" tabIndex={-1}>
      <LoginNotice />
      {dayKey ? (
        <div
          className="planner__views"
          onClickCapture={rememberFirst}
          onDoubleClick={() => firstClick.current && openWeek(...firstClick.current)}
        >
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
