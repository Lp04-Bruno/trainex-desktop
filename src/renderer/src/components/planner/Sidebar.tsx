import type { ReactElement } from 'react'
import { dayKeyFromDate, formatDayLabel } from '../../lib/date'
import type { DayBucket } from '../../lib/schedule'
import { formatTermineCount } from '../../lib/trainexEvent'
import { useNow } from '../../stores/clock'
import { importFile, selectDay, useSchedule } from '../../stores/schedule'
import { openSettings } from '../../stores/view'

type Props = { days: DayBucket[]; selectedDayKey: string | null }

export function Sidebar({ days, selectedDayKey }: Props): ReactElement {
  const todayKey = dayKeyFromDate(new Date(useNow()))

  return (
    <aside className="sidebar">
      <div className="sidebar__header">Tage</div>
      {days.length === 0 ? (
        <NoDays />
      ) : (
        <div className="day-list" role="list">
          {days.map((day) => (
            <button
              key={day.key}
              type="button"
              className={day.key === selectedDayKey ? 'day-item day-item--active' : 'day-item'}
              onClick={() => selectDay(day.key)}
            >
              <div className="day-item__row">
                <div className="day-item__label">{formatDayLabel(day.date)}</div>
                {day.key === todayKey && <span className="pill pill--tiny">Heute</span>}
              </div>
              <div className="day-item__meta">{formatTermineCount(day.lessons.length)}</div>
            </button>
          ))}
        </div>
      )}
    </aside>
  )
}

function NoDays(): ReactElement {
  const loaded = useSchedule((s) => s.source !== null)
  if (loaded) return <div className="empty">Der geladene Stundenplan enthält keine Termine.</div>

  return (
    <div className="empty">
      <div>Lade deinen Stundenplan, um Termine zu sehen.</div>
      <button className="btn" onClick={openSettings}>
        Bei TraiNex anmelden
      </button>
      <button className="btn btn--ghost" onClick={importFile}>
        ICS importieren
      </button>
    </div>
  )
}
