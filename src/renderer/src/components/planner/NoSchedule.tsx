import type { ReactElement } from 'react'
import { hasPlan, useSchedule } from '../../stores/schedule'
import { isSignedIn, useSettings } from '../../stores/settings'
import { reload, useSync } from '../../stores/sync'
import { openSettings, showArea } from '../../stores/view'

export function NoSchedule(): ReactElement {
  const planned = useSchedule(hasPlan)
  const signedIn = useSettings(isSignedIn)
  const busy = useSync((s) => s.busy)
  if (planned) return <div className="empty">Der geladene Stundenplan enthält keine Termine.</div>

  if (!signedIn) {
    return (
      <div className="empty">
        <div>Alle importierten Kalender sind ausgeblendet.</div>
        <button
          className="btn"
          onClick={() => {
            showArea('files')
            openSettings()
          }}
        >
          Zu den Kalenderdateien
        </button>
      </div>
    )
  }
  return (
    <div className="empty">
      <div>Es ist kein Stundenplan gespeichert.</div>
      <button className="btn" onClick={reload} aria-disabled={busy}>
        {busy ? 'Lädt…' : 'Stundenplan laden'}
      </button>
    </div>
  )
}
