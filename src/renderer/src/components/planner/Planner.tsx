import type { ReactElement } from 'react'
import { useSchedule } from '../../stores/schedule'
import { useView } from '../../stores/view'
import { Agenda } from './Agenda'
import { Sidebar } from './Sidebar'
import { Week } from './Week'

export function Planner(): ReactElement {
  const days = useSchedule((s) => s.days)
  const selectedDayKey = useSchedule((s) => s.selectedDayKey)

  const inWeek = useView((s) => s.period === 'week')

  if (inWeek && selectedDayKey) {
    return (
      <main className="planner planner--week">
        <Week days={days} dayKey={selectedDayKey} />
      </main>
    )
  }
  return (
    <main className="planner">
      <Sidebar days={days} selectedDayKey={selectedDayKey} />
      <Agenda
        dayKey={selectedDayKey}
        lessons={days.find((day) => day.key === selectedDayKey)?.lessons ?? []}
      />
    </main>
  )
}
