import type { ReactElement } from 'react'
import { formatSavedAt } from '../../lib/date'
import { useNow } from '../../stores/clock'
import { useSchedule } from '../../stores/schedule'
import { useSettings } from '../../stores/settings'
import { reload, useSync } from '../../stores/sync'
import { openSettings } from '../../stores/view'

/** Says that the saved login could not refresh the schedule, and what to do about it. */
export function SyncNotice(): ReactElement | null {
  const problem = useSync((s) => s.problem)
  const busy = useSync((s) => s.busy)
  const savedAt = useSchedule((s) => s.savedAt)
  const autoRefreshEnabled = useSettings((s) => s.autoRefreshEnabled)
  const now = useNow()
  if (!problem) return null

  return (
    <div className="notice" role="status">
      <div>
        <b>Der Stundenplan ist nicht auf dem neuesten Stand.</b> {problem.error}
        {savedAt !== null && ` Du siehst den Stand von ${formatSavedAt(savedAt, new Date(now))}.`}
        {autoRefreshEnabled &&
          problem.reason !== 'login' &&
          ' Die App versucht es von selbst noch einmal.'}
      </div>
      {problem.reason === 'login' ? (
        <button className="btn" onClick={openSettings}>
          Zur Anmeldung
        </button>
      ) : (
        <button className="btn" onClick={reload} disabled={busy}>
          Erneut versuchen
        </button>
      )}
    </div>
  )
}
