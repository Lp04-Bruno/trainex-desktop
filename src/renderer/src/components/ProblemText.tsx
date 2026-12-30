import type { ReactElement } from 'react'
import { formatSavedAt } from '../../../shared/date'
import { useNow } from '../stores/clock'
import { useSchedule } from '../stores/schedule'
import { useSync } from '../stores/sync'

export function ProblemText(): ReactElement | null {
  const problem = useSync((s) => s.problem)
  const savedAt = useSchedule((s) => s.savedAt)
  const now = useNow()
  if (!problem) return null

  return (
    <>
      <b>Der Stundenplan ist möglicherweise nicht aktuell.</b> {problem.error}
      {savedAt !== null && ` Zuletzt aktualisiert: ${formatSavedAt(savedAt, new Date(now))}.`}
    </>
  )
}
