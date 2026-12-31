import type { CSSProperties, MouseEvent, ReactElement } from 'react'
import {
  dateFromDayKey,
  dayKeyFromDate,
  formatDayTitle,
  formatMonth,
  formatTime
} from '../../../../shared/date'
import type { Lesson } from '../../../../shared/plan/lessons'
import { classes } from '../../lib/dom'
import { monthKeyOf, monthOf, shortNameOf } from '../../lib/month'
import { isExamAhead, isLoaded, stateOf, type DayBucket } from '../../lib/schedule'
import { useLessonStyle, useNow, useSchedule } from '../../stores/schedule'
import { isWide, openDay, openWeek, useIsWide } from '../../stores/view'
import styles from './Month.module.css'
import { FreeDays, ViewHeading } from './ViewParts'

const MOST_NAMES = 3

export function Month({ days, dayKey }: { days: DayBucket[]; dayKey: string }): ReactElement {
  const isWide = useIsWide()
  const weeks = monthOf(days, dayKey)
  const own = weeks.flat().filter((day) => monthKeyOf(day.key) === monthKeyOf(dayKey))
  const isFree = own.every((day) => day.lessons.length === 0)
  const loaded = useSchedule((s) => own.some((day) => isLoaded(s.loaded, day.key)))

  return (
    <section className={styles.month} aria-label="Monat">
      {!isWide && <ViewHeading title={formatMonth(dateFromDayKey(dayKey))} />}
      {isFree && !isWide ? (
        <FreeDays
          title={
            loaded ? 'Keine Termine in diesem Monat' : 'Für diesen Monat sind keine Daten vorhanden'
          }
          after={own[own.length - 1].key}
        />
      ) : (
        <div className={styles.scroll}>
          <div className={styles.grid} style={{ '--days': weeks[0].length } as CSSProperties}>
            {weeks[0].map((day) => (
              <div key={day.key} className={styles.weekday} aria-hidden="true">
                {day.date.toLocaleDateString('de-DE', { weekday: 'short' })}
              </div>
            ))}
            {weeks.flat().map((day) => (
              <MonthDay
                key={day.key}
                day={day}
                isSelected={day.key === dayKey}
                isOutside={!own.includes(day)}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

type MonthDayProps = { day: DayBucket; isSelected: boolean; isOutside: boolean }

function MonthDay({ day, isSelected, isOutside }: MonthDayProps): ReactElement {
  const now = new Date(useNow())
  const loaded = useSchedule((s) => isLoaded(s.loaded, day.key))
  const { lessons } = day
  const free = lessons.length === 0
  const details = free ? [loaded ? 'frei' : 'keine Daten'] : lessons.map(describe)
  const title = formatDayTitle(day.date, now)
  const look = classes(
    styles.day,
    free && styles.free,
    isSelected && styles.selected,
    isOutside && styles.outside
  )

  const choose = ({ detail }: MouseEvent): void => {
    if (detail > 1) return
    if (detail === 0 && isSelected && isWide()) openWeek(day.key)
    else openDay(day.key)
  }

  return (
    <button
      className={look}
      aria-current={day.key === dayKeyFromDate(now) ? 'date' : undefined}
      aria-pressed={isSelected}
      aria-label={[title, ...details].join(', ')}
      title={[title, ...details].join('\n')}
      data-day={day.key}
      onClick={choose}
    >
      <span className={styles.head}>
        <b>{day.date.getDate()}</b>
        {lessons.length > MOST_NAMES && <span>+{lessons.length - MOST_NAMES}</span>}
        {free && <span>{loaded ? 'frei' : '–'}</span>}
      </span>
      {lessons.slice(0, MOST_NAMES).map((lesson) => (
        <ShortLesson key={lesson.id} lesson={lesson} />
      ))}
    </button>
  )
}

function ShortLesson({ lesson }: { lesson: Lesson }): ReactElement {
  const colors = useLessonStyle(lesson)
  const now = useNow()
  const isPast = stateOf(lesson, now) === 'past'
  const { name, number } = shortNameOf(lesson.subject)
  return (
    <span
      className={classes(
        styles.lesson,
        lesson.cancelled ? styles.cancelled : isPast && styles.past,
        isExamAhead(lesson, now) && styles.exam
      )}
      style={colors}
      data-lesson={lesson.id}
    >
      <span className={styles.name}>{name}</span>
      {number && <span>{number}</span>}
      {lesson.change && !lesson.cancelled && <span className={styles.changed} />}
    </span>
  )
}

function describe(lesson: Lesson): string {
  const { start, end, subject, module, note, room, cancelled, change } = lesson
  const what = [
    `${formatTime(start)} bis ${formatTime(end)} ${subject}`,
    module,
    note,
    room?.number
  ]
  const news = cancelled ? 'abgesagt' : change === 'added' ? 'neuer Termin' : change && 'geändert'
  return [...what, news].filter(Boolean).join(', ')
}
