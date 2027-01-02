import { useRef, type MouseEvent, type ReactElement } from 'react'
import { useSchedule } from '../../stores/schedule'
import { useSync } from '../../stores/sync'
import { openAccount, openWeek, useIsWide, usePeriodInTitle } from '../../stores/view'
import { ProblemText } from '../RefreshButton'
import { Button } from '../ui/Button'
import { Agenda } from './Agenda'
import { Month } from './Month'
import styles from './Planner.module.css'
import { SubjectEditor } from './SubjectEditor'
import { NoSchedule } from './ViewParts'
import { Week } from './Week'

type DayAndLesson = Parameters<typeof openWeek>

function clickedInMonth(target: Element): DayAndLesson | null {
  const dayKey = target.closest<HTMLElement>('[data-day]')?.dataset.day
  if (!dayKey) return null
  return [dayKey, target.closest<HTMLElement>('[data-lesson]')?.dataset.lesson]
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
    <main className={styles.planner} aria-label="Stundenplan" tabIndex={-1}>
      <LoginNotice />
      {dayKey ? (
        <div
          className={styles.views}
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
      <SubjectEditor />
    </main>
  )
}

function LoginNotice(): ReactElement | null {
  const refused = useSync((s) => s.problem?.reason === 'login')
  if (!refused) return null

  return (
    <div className={styles.notice} role="status">
      <div>
        <ProblemText />
      </div>
      <Button onClick={openAccount}>Zur Anmeldung</Button>
    </div>
  )
}
