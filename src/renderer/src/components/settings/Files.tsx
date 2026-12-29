import type { ReactElement } from 'react'
import { exportEvents, importFile, useSchedule } from '../../stores/schedule'
import { useSettings } from '../../stores/settings'
import { useSync } from '../../stores/sync'
import { Row } from './Row'

export function Files(): ReactElement {
  const empty = useSchedule((s) => s.events.length === 0)
  const busy = useSync((s) => s.busy)
  const autoRefresh = useSettings((s) => s.autoRefreshEnabled)
  return (
    <>
      <Row
        title="Importieren"
        hint={
          autoRefresh
            ? 'Ersetzt den angezeigten Plan, bis er das nächste Mal aus TraiNex geladen wird'
            : 'Ersetzt den angezeigten Plan'
        }
      >
        <button className="btn btn--ghost" onClick={importFile} disabled={busy}>
          ICS importieren
        </button>
      </Row>
      <Row title="Exportieren" hint="Jede Stunde einzeln, wie in TraiNex">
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
