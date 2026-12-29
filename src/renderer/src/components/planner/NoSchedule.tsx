import type { ReactElement } from 'react'
import { useSchedule } from '../../stores/schedule'
import { reload, useSync } from '../../stores/sync'

export function NoSchedule(): ReactElement {
  const loaded = useSchedule((s) => s.source !== null)
  const busy = useSync((s) => s.busy)
  if (loaded) return <div className="empty">Der geladene Stundenplan enthält keine Termine.</div>

  // Only while logged in, otherwise the first steps stand here
  return (
    <div className="empty">
      <div>Es ist kein Stundenplan gespeichert.</div>
      <button className="btn" onClick={reload} aria-disabled={busy}>
        {busy ? 'Lädt…' : 'Stundenplan laden'}
      </button>
    </div>
  )
}
