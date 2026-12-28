import type { ReactElement } from 'react'
import { formatSavedAt } from '../lib/date'
import { useNow } from '../stores/clock'
import { importFile, useSchedule } from '../stores/schedule'
import { useSync } from '../stores/sync'
import { openPlanner, openSettings, useView } from '../stores/view'

export function TopBar(): ReactElement {
  const busy = useSync((s) => s.busy)
  const inSettings = useView((s) => s.view === 'settings')

  return (
    <header className="topbar">
      <div className="topbar__title">
        <div className="topbar__h1">TraiNex Desktop</div>
        <div className="topbar__sub">Dein Stundenplan aus TraiNex</div>
      </div>

      <div className="topbar__actions">
        <button className="btn btn--ghost" onClick={importFile} disabled={busy}>
          ICS importieren
        </button>
        <button
          className={inSettings ? 'btn' : 'btn btn--ghost'}
          onClick={inSettings ? openPlanner : openSettings}
        >
          {inSettings ? 'Startseite' : 'Einstellungen'}
        </button>
        <Status />
      </div>
    </header>
  )
}

function Status(): ReactElement {
  const status = useSchedule((s) => s.status)
  const savedAt = useSchedule((s) => s.savedAt)
  const now = useNow()
  const text =
    savedAt !== null && status.startsWith('Geladen:')
      ? `${status}, Stand: ${formatSavedAt(savedAt, new Date(now))}`
      : status
  return (
    <div className="status" title={text}>
      {text}
    </div>
  )
}
