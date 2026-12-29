import type { ReactElement } from 'react'
import { useSchedule } from '../../stores/schedule'
import { isSignedIn, useSettings } from '../../stores/settings'
import { reload, useSync } from '../../stores/sync'
import { openSettings, showArea } from '../../stores/view'

/** Without a schedule and a login the first steps stand here instead. */
export function NoSchedule(): ReactElement {
  const hasPlan = useSchedule((s) => s.plan !== null)
  const signedIn = useSettings(isSignedIn)
  const busy = useSync((s) => s.busy)
  if (hasPlan) return <div className="empty">Der geladene Stundenplan enthält keine Termine.</div>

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
