import type { ReactElement } from 'react'
import { importFile, useSchedule } from '../../stores/schedule'
import { openAccount } from '../../stores/view'

export function NoSchedule(): ReactElement {
  const loaded = useSchedule((s) => s.source !== null)
  if (loaded) return <div className="empty">Der geladene Stundenplan enthält keine Termine.</div>

  return (
    <div className="empty">
      <div>Lade deinen Stundenplan, um Termine zu sehen.</div>
      <button className="btn" onClick={openAccount}>
        Bei TraiNex anmelden
      </button>
      <button className="btn btn--ghost" onClick={importFile}>
        ICS importieren
      </button>
    </div>
  )
}
