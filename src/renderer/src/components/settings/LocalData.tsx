import type { ReactElement } from 'react'
import { deleteSchedule } from '../../stores/schedule'
import { deleteAllData, setTroubleshooting, showLog, useSettings } from '../../stores/settings'
import { useSync } from '../../stores/sync'

export function LocalData(): ReactElement {
  const troubleshooting = useSettings((s) => s.troubleshooting)
  const busy = useSync((s) => s.busy)
  return (
    <>
      <div className="settings__row">
        <button className="btn btn--ghost" onClick={showLog}>
          Log anzeigen
        </button>
        <button className="btn btn--ghost" onClick={deleteSchedule} disabled={busy}>
          Stundenplan und Log löschen
        </button>
        <button className="btn btn--ghost" onClick={deleteAllData}>
          Alle lokalen Daten löschen
        </button>
      </div>
      <div className="settings__hint">
        „Alle lokalen Daten löschen“ entfernt auch die gespeicherte Anmeldung und alle
        Einstellungen. Exportierte Dateien bleiben erhalten.
      </div>
      <label className="settings__checkbox">
        <input
          type="checkbox"
          checked={troubleshooting}
          onChange={(e) => void setTroubleshooting(e.target.checked)}
        />
        Fehlersuche: den geladenen Kalender zusätzlich neben dem Log ablegen
      </label>
    </>
  )
}
