import type { CSSProperties, MouseEvent, ReactElement } from 'react'
import {
  dateFromDayKey,
  dayKeyFromDate,
  formatDayTitle,
  formatMonth,
  formatTime
} from '../../../../shared/date'
import type { Lesson } from '../../../../shared/plan/lessons'
import { monthKeyOf, monthOf, shortNameOf } from '../../lib/month'
import { isLoaded, stateOf, type DayBucket } from '../../lib/schedule'
import { subjectKey } from '../../lib/subjectColors'
import { useNow } from '../../stores/clock'
import { useSchedule } from '../../stores/schedule'
import { isWide, openDay, openWeek, useIsWide } from '../../stores/view'
import { FreeDays } from './FreeDays'
import { ViewHeading } from './ViewHeading'

const MOST_NAMES = 3

export function Month({ days, dayKey }: { days: DayBucket[]; dayKey: string }): ReactElement {
  const isWide = useIsWide()
  const weeks = monthOf(days, dayKey)
  const own = weeks.flat().filter((day) => monthKeyOf(day.key) === monthKeyOf(dayKey))
  const isFree = own.every((day) => day.lessons.length === 0)
  const loaded = useSchedule((s) => own.some((day) => isLoaded(s.loaded, day.key)))

  return (
    <section className="month" aria-label="Monat">
      {!isWide && <ViewHeading title={formatMonth(dateFromDayKey(dayKey))} />}
      {isFree && !isWide ? (
        <FreeDays
          title={
            loaded ? 'Keine Termine in diesem Monat' : 'Für diesen Monat sind keine Daten vorhanden'
          }
          after={own[own.length - 1].key}
        />
      ) : (
        <div className="month__scroll">
          <div className="month__grid" style={{ '--days': weeks[0].length } as CSSProperties}>
            {weeks[0].map((day) => (
              <div key={day.key} className="month__weekday" aria-hidden="true">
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
  const className = [
    'month__day',
    free && 'month__day--free',
    isSelected && 'month__day--selected',
    isOutside && 'month__day--outside'
  ]

  const choose = ({ detail }: MouseEvent): void => {
    if (detail > 1) return
    if (detail === 0 && isSelected && isWide()) openWeek(day.key)
    else openDay(day.key)
  }

  return (
    <button
      className={className.filter(Boolean).join(' ')}
      aria-current={day.key === dayKeyFromDate(now) ? 'date' : undefined}
      aria-pressed={isSelected}
      aria-label={[title, ...details].join(', ')}
      title={[title, ...details].join('\n')}
      data-day={day.key}
      onClick={choose}
    >
      <span className="month__head">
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
  const color = useSchedule((s) => s.colors[subjectKey(lesson.subject)])
  const isPast = stateOf(lesson, useNow()) === 'past'
  const { name, number } = shortNameOf(lesson.subject)
  const look = lesson.cancelled ? 'cancelled' : isPast ? 'past' : 'later'
  return (
    <span
      className={`month__lesson subject-${color} month__lesson--${look}`}
      data-lesson={lesson.id}
    >
      <span className="month__name">{name}</span>
      {number && <span>{number}</span>}
      {lesson.change && !lesson.cancelled && <span className="month__changed" />}
    </span>
  )
}

function describe({ start, end, subject, room, cancelled, change }: Lesson): string {
  const what = [`${formatTime(start)} bis ${formatTime(end)} ${subject}`, room?.number]
  const news = cancelled ? 'abgesagt' : change === 'added' ? 'neuer Termin' : change && 'geändert'
  return [...what, news].filter(Boolean).join(', ')
}
