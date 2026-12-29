import { Fragment, type ReactElement } from 'react'
import {
  dateFromDayKey,
  dayKeyFromDate,
  formatDayTitle,
  formatDuration
} from '../../../../shared/date'
import type { Lesson } from '../../../../shared/lessons'
import { isLoaded, pauseBefore, stateOf } from '../../lib/schedule'
import { useNow } from '../../stores/clock'
import { useSchedule } from '../../stores/schedule'
import { FreeDays } from './FreeDays'
import { LessonCard } from './LessonCard'
import { ViewHeading } from './ViewHeading'

type Props = { dayKey: string; lessons: Lesson[] }

export function Agenda({ dayKey, lessons }: Props): ReactElement {
  const now = new Date(useNow())
  const loaded = useSchedule((s) => isLoaded(s.loaded, dayKey))
  return (
    <section className="agenda">
      <ViewHeading
        title={formatDayTitle(dateFromDayKey(dayKey), now)}
        isToday={dayKey === dayKeyFromDate(now)}
      />
      {lessons.length === 0 ? (
        <FreeDays
          title={loaded ? 'Keine Termine' : 'Dieser Tag ist nicht geladen'}
          after={dayKey}
        />
      ) : (
        <Lessons dayKey={dayKey} lessons={lessons} />
      )}
    </section>
  )
}

function Lessons({ dayKey, lessons }: { dayKey: string; lessons: Lesson[] }): ReactElement {
  const now = useNow()
  // On other days there is nothing to tell apart
  const isToday = dayKey === dayKeyFromDate(new Date(now))
  const states = lessons.map((lesson) => (isToday ? stateOf(lesson, now) : 'later'))
  const idle = !lessons.some((lesson, i) => states[i] === 'current' && !lesson.cancelled)
  const next =
    isToday && idle ? lessons.find((l, i) => states[i] === 'later' && !l.cancelled) : null

  return (
    <ul className="lessons">
      {lessons.map((lesson, i) => {
        const pause = pauseBefore(lessons, i)
        return (
          <Fragment key={lesson.id}>
            {pause > 0 && <li className="lessons__pause">{formatDuration(pause)} Pause</li>}
            <LessonCard lesson={lesson} state={lesson === next ? 'next' : states[i]} />
          </Fragment>
        )
      })}
    </ul>
  )
}
