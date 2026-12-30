import type { ReactElement } from 'react'
import {
  dayKeyFromIso,
  formatDayAndMonth,
  formatDayTitle,
  formatTime
} from '../../../../shared/date'
import { nextLessonAfter } from '../../lib/schedule'
import { useNow } from '../../stores/clock'
import { hasPlan, selectDay, useSchedule } from '../../stores/schedule'
import { Button } from '../ui/Button'

export function FreeDays({ title, after }: { title: string; after: string }): ReactElement {
  const days = useSchedule((s) => s.days)
  const planned = useSchedule(hasPlan)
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
          <Button variant="ghost" onClick={() => selectDay(dayKeyFromIso(next.start))}>
            Zum {formatDayAndMonth(new Date(next.start))}
          </Button>
        </>
      ) : (
        <div>
          {planned
            ? 'In TraiNex sind noch keine weiteren Termine eingetragen.'
            : 'Danach sind keine weiteren Termine eingetragen.'}
        </div>
      )}
    </div>
  )
}
