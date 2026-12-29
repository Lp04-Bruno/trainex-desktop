import type { ReactElement } from 'react'
import {
  dayKeyFromIso,
  formatDayAndMonth,
  formatDayTitle,
  formatTime
} from '../../../../shared/date'
import { nextLessonAfter } from '../../lib/schedule'
import { useNow } from '../../stores/clock'
import { selectDay, useSchedule } from '../../stores/schedule'

/** Says when it goes on, and leads there. */
export function FreeDays({ title, after }: { title: string; after: string }): ReactElement {
  const days = useSchedule((s) => s.days)
  const now = useNow()
  const next = nextLessonAfter(days, after)

  return (
    <div className="empty">
      <b>{title}</b>
      {next ? (
        <>
          <div>
            Weiter geht es am {formatDayTitle(new Date(next.start), new Date(now))}, um{' '}
            {formatTime(next.start)} Uhr mit {next.subject}
            {next.room && (
              <>
                {' '}
                in <b>{next.room.number}</b>
              </>
            )}
            .
          </div>
          <button className="btn btn--ghost" onClick={() => selectDay(dayKeyFromIso(next.start))}>
            Zum {formatDayAndMonth(new Date(next.start))}
          </button>
        </>
      ) : (
        <div>TraiNex hat noch keine späteren Termine geliefert.</div>
      )}
    </div>
  )
}
