import { useEffect, type ReactElement } from 'react'
import type { Calendar } from '../../../../shared/api'
import { dayKeyFromDate, formatDayAndMonth } from '../../../../shared/date'
import { formatTermineCount } from '../../../../shared/plan/trainexEvent'
import { keepFocus } from '../../lib/focus'
import {
  exportSchedule,
  hideCalendar,
  importFile,
  removeCalendar,
  useSchedule
} from '../../stores/schedule'
import { Row, Toggle } from './Row'

export function Files(): ReactElement {
  const calendars = useSchedule((s) => s.calendars)
  const empty = useSchedule((s) => s.days.length === 0)
  useEffect(keepFocus, [calendars.length])
  return (
    <>
      <Row title="Importieren">
        <button className="btn btn--ghost" onClick={importFile}>
          ICS importieren
        </button>
      </Row>
      {calendars.map((calendar) => (
        <CalendarRow key={calendar.id} calendar={calendar} />
      ))}
      <Row title="Exportieren">
        <div className="buttons">
          <button
            className="btn btn--ghost"
            onClick={() => void exportSchedule('json')}
            disabled={empty}
          >
            Als JSON
          </button>
          <button
            className="btn btn--ghost"
            onClick={() => void exportSchedule('csv')}
            disabled={empty}
          >
            Als CSV
          </button>
        </div>
      </Row>
    </>
  )
}

function CalendarRow({ calendar }: { calendar: Calendar }): ReactElement {
  const { id, name, hidden, count, doubles, importedAt } = calendar
  const date = new Date(importedAt)
  const day =
    dayKeyFromDate(date) === dayKeyFromDate(new Date()) ? 'heute' : `am ${formatDayAndMonth(date)}`
  const some = doubles === 1 ? '1 davon ist' : `${doubles} davon sind`
  const all = count === 1 ? 'Er ist' : 'Alle sind'
  return (
    <Row
      title={name}
      hint={
        `${formatTermineCount(count)}, ${day} importiert` +
        (doubles > 0 ? `. ${doubles === count ? all : some} bereits im Stundenplan enthalten.` : '')
      }
    >
      <div className="buttons">
        <Toggle
          aria-label={`„${name}“ anzeigen`}
          title={hidden ? 'Anzeigen' : 'Ausblenden'}
          checked={!hidden}
          onCheckedChange={(shown) => void hideCalendar(id, !shown)}
        />
        <button
          className="btn btn--ghost"
          aria-label={`„${name}“ entfernen`}
          onClick={() => void removeCalendar(calendar)}
        >
          Entfernen
        </button>
      </div>
    </Row>
  )
}
