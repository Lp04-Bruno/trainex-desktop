import type { ReactElement } from 'react'
import { deleteSchedule } from '../../stores/schedule'
import { deleteAllData, setTroubleshooting, showLog, useSettings } from '../../stores/settings'
import { useSync } from '../../stores/sync'
import { Row, SwitchRow } from './Row'

export function LocalData(): ReactElement {
  const troubleshooting = useSettings((s) => s.troubleshooting)
  const busy = useSync((s) => s.busy)
  return (
    <>
      <Row title="Log" hint="Hilft bei Problemen mit dem Laden, ohne Passwort und Termine">
        <button className="btn btn--ghost" onClick={showLog}>
          Log anzeigen
        </button>
      </Row>
      <SwitchRow
        title="Fehlersuche"
        hint="Legt den geladenen Kalender zusätzlich neben dem Log ab"
        checked={troubleshooting}
        onChange={setTroubleshooting}
      />
      <Row
        title="Stundenplan und Log"
        hint="Die Anmeldung und importierte Kalender bleiben gespeichert"
      >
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
        hint="Auch importierte Kalender, die Anmeldung und alle Einstellungen. Exportierte Dateien bleiben erhalten."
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
