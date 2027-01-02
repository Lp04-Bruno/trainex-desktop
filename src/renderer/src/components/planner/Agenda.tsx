import { Fragment, type ReactElement } from 'react'
import {
  dateFromDayKey,
  dayKeyFromDate,
  formatDayTitle,
  formatDuration
} from '../../../../shared/date'
import type { Lesson } from '../../../../shared/plan/lessons'
import { classes } from '../../lib/dom'
import { isLoaded, pauseBefore, stateOf } from '../../lib/schedule'
import { useNow, useSchedule, useSlide } from '../../stores/schedule'
import styles from './Agenda.module.css'
import { Exams } from './Exams'
import { LessonCard } from './LessonCard'
import { TasksWithoutLesson } from './Tasks'
import { FreeDays, ViewHeading } from './ViewParts'

type Props = { dayKey: string; lessons: Lesson[] }

export function Agenda({ dayKey, lessons }: Props): ReactElement {
  const now = new Date(useNow())
  const loaded = useSchedule((s) => isLoaded(s.loaded, dayKey))
  const slide = useSlide(dayKey)
  return (
    <section className={styles.agenda} aria-label="Tag">
      <div key={dayKey} className={classes(styles.day, slide)}>
        <ViewHeading
          title={formatDayTitle(dateFromDayKey(dayKey), now)}
          isToday={dayKey === dayKeyFromDate(now)}
        />
        <div className={styles.scroll}>
          {lessons.length === 0 ? (
            <FreeDays
              title={loaded ? 'Keine Termine' : 'Für diesen Tag sind keine Daten vorhanden'}
              after={dayKey}
            />
          ) : (
            <Lessons dayKey={dayKey} lessons={lessons} />
          )}
          <TasksWithoutLesson />
          <Exams />
        </div>
      </div>
    </section>
  )
}

function Lessons({ dayKey, lessons }: { dayKey: string; lessons: Lesson[] }): ReactElement {
  const now = useNow()
  const isToday = dayKey === dayKeyFromDate(new Date(now))
  const states = lessons.map((lesson) => (isToday ? stateOf(lesson, now) : 'later'))
  const idle = !lessons.some((lesson, i) => states[i] === 'current' && !lesson.cancelled)
  const next =
    isToday && idle ? lessons.find((l, i) => states[i] === 'later' && !l.cancelled) : null

  return (
    <ul className={styles.lessons}>
      {lessons.map((lesson, i) => {
        const pause = pauseBefore(lessons, i)
        return (
          <Fragment key={lesson.id}>
            {pause > 0 && <li className={styles.pause}>{formatDuration(pause)} Pause</li>}
            <LessonCard editable lesson={lesson} state={lesson === next ? 'next' : states[i]} />
          </Fragment>
        )
      })}
    </ul>
  )
}
