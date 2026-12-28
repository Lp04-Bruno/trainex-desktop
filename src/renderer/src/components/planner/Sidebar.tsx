import { useEffect, useState, type ReactElement } from 'react'
import { dayKeyFromDate, formatDayLabel } from '../../lib/date'
import type { DayBucket } from '../../lib/schedule'
import { formatTermineCount } from '../../lib/trainexEvent'
import { useNow } from '../../stores/clock'
import { selectDay, useSchedule } from '../../stores/schedule'
import { hasSavedPassword, useSettings } from '../../stores/settings'
import { reload, RELOAD_COOLDOWN_MS, useSync } from '../../stores/sync'
import { openSettings } from '../../stores/view'

type Props = { days: DayBucket[]; selectedDayKey: string | null }

export function Sidebar({ days, selectedDayKey }: Props): ReactElement {
  const todayKey = dayKeyFromDate(new Date(useNow()))

  return (
    <aside className="sidebar">
      <div className="sidebar__header">Stundenplan</div>
      <LoadActions />

      <div className="sidebar__header">Tage</div>
      {days.length === 0 ? (
        <div className="empty">Lade deinen Stundenplan, um Termine zu sehen.</div>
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
              <div className="day-item__meta">{formatTermineCount(day.events.length)}</div>
            </button>
          ))}
        </div>
      )}
    </aside>
  )
}

function LoadActions(): ReactElement {
  const source = useSchedule((s) => s.source)
  const canReload = useSettings(hasSavedPassword)

  return (
    <div className="sync">
      {source === null && (
        <div className="sync__hint">
          Tipp: Öffne <b>Einstellungen</b> und lade deinen Stundenplan direkt aus TraiNex.
        </div>
      )}

      {canReload && <ReloadButton />}

      {!canReload && source === 'cache' && (
        <button className="btn" onClick={openSettings}>
          Stundenplan vom Server laden
        </button>
      )}

      {source === null && (
        <button className="btn" onClick={openSettings}>
          Zu den Einstellungen
        </button>
      )}
    </div>
  )
}

function ReloadButton(): ReactElement {
  const busy = useSync((s) => s.busy)
  const waitMin = useReloadWait()
  return (
    <button className="btn" onClick={reload} disabled={busy || waitMin > 0}>
      {busy
        ? 'Wird aktualisiert…'
        : waitMin > 0
          ? `Stundenplan neu laden (in ${waitMin} min)`
          : 'Stundenplan neu laden'}
    </button>
  )
}

/** Minutes until the schedule may be reloaded, counting down. */
function useReloadWait(): number {
  const lastReloadAt = useSync((s) => s.lastReloadAt)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (lastReloadAt === null) return
    const id = window.setInterval(() => {
      setNow(Date.now())
      if (Date.now() - lastReloadAt >= RELOAD_COOLDOWN_MS) window.clearInterval(id)
    }, 1_000)
    return () => window.clearInterval(id)
  }, [lastReloadAt])

  if (lastReloadAt === null) return 0
  const elapsed = Math.max(now, lastReloadAt) - lastReloadAt
  return Math.ceil(Math.max(0, RELOAD_COOLDOWN_MS - elapsed) / 60_000)
}
