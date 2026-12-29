import { useEffect, type ReactElement } from 'react'
import { dayKeyFromDate, formatDayAndMonth } from '../../../../shared/date'
import { formatTermineCount } from '../../../../shared/trainexEvent'
import { keepFocus } from '../../lib/focus'
import {
  exportEvents,
  hideCalendar,
  importFile,
  removeCalendar,
  useSchedule,
  type Calendar
} from '../../stores/schedule'
import { Row, Toggle } from './Row'

export function Files(): ReactElement {
  const calendars = useSchedule((s) => s.calendars)
  const empty = useSchedule((s) => s.events.length === 0)
  // The button that removed one is gone with it
  useEffect(keepFocus, [calendars.length])
  return (
    <>
      <Row
        title="Importieren"
        hint="Steht dann zusammen mit dem Plan aus TraiNex im Kalender und bleibt beim Aktualisieren erhalten"
      >
        <button className="btn btn--ghost" onClick={importFile}>
          ICS importieren
        </button>
      </Row>
      {calendars.map((calendar) => (
        <CalendarRow key={calendar.id} calendar={calendar} />
      ))}
      <Row title="Exportieren" hint="Alles, was angezeigt wird, jede Stunde einzeln">
        <div className="buttons">
          <button
            className="btn btn--ghost"
            onClick={() => void exportEvents('json')}
            disabled={empty}
          >
            Export JSON
          </button>
          <button
            className="btn btn--ghost"
            onClick={() => void exportEvents('csv')}
            disabled={empty}
          >
            Export CSV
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
  const known = doubles === count ? 'alle' : doubles
  return (
    <Row
      title={name}
      hint={
        `${formatTermineCount(count)}, ${day} importiert` +
        (doubles > 0 ? `. Davon ${doubles === 1 ? 'steht' : 'stehen'} ${known} schon im Plan.` : '')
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
