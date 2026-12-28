import { useMemo, type ReactElement } from 'react'
import { groupByDay } from '../../lib/schedule'
import { useSchedule } from '../../stores/schedule'
import { Agenda } from './Agenda'
import { Sidebar } from './Sidebar'

export function Planner(): ReactElement {
  const events = useSchedule((s) => s.events)
  const selectedDayKey = useSchedule((s) => s.selectedDayKey)
  const days = useMemo(() => groupByDay(events), [events])

  return (
    <main className="planner">
      <Sidebar days={days} selectedDayKey={selectedDayKey} />
      <Agenda
        dayKey={selectedDayKey}
        events={days.find((day) => day.key === selectedDayKey)?.events ?? []}
      />
    </main>
  )
}
