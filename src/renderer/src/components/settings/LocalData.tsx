import type { ReactElement } from 'react'
import { deleteSchedule } from '../../stores/schedule'
import { changeSettings, deleteAllData, showLog, useSettings } from '../../stores/settings'
import { useSync } from '../../stores/sync'
import { Row, SwitchRow } from './Row'

export function LocalData(): ReactElement {
  const troubleshooting = useSettings((s) => s.troubleshooting)
  const busy = useSync((s) => s.busy)
  return (
    <>
      <Row title="Log" hint="Enthält weder Passwort noch Termine">
        <button className="btn btn--ghost" onClick={showLog}>
          Log anzeigen
        </button>
      </Row>
      <SwitchRow
        title="Fehlersuche"
        hint="Speichert eine Kopie des geladenen Stundenplans im Log-Ordner"
        checked={troubleshooting}
        onChange={(on) => changeSettings({ troubleshooting: on })}
      />
      <Row title="Stundenplan und Log" hint="Anmeldung und importierte Kalender bleiben erhalten">
        <button
          className="btn btn--ghost"
          aria-label="Stundenplan und Log löschen"
          onClick={deleteSchedule}
          disabled={busy}
        >
          Löschen
        </button>
      </Row>
      <Row
        title="Alle lokalen Daten"
        hint="Löscht auch importierte Kalender, Anmeldung und Einstellungen"
      >
        <button
          className="btn btn--ghost"
          aria-label="Alle lokalen Daten löschen"
          onClick={deleteAllData}
        >
          Löschen
        </button>
      </Row>
    </>
  )
}
