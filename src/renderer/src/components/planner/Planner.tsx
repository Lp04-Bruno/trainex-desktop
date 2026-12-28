import type { ReactElement } from 'react'
import { useSchedule } from '../../stores/schedule'
import { Agenda } from './Agenda'
import { Sidebar } from './Sidebar'

export function Planner(): ReactElement {
  const days = useSchedule((s) => s.days)
  const selectedDayKey = useSchedule((s) => s.selectedDayKey)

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
