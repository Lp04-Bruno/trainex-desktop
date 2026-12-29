import type { CSSProperties, ReactElement } from 'react'
import { formerRoom, formerTime } from '../../../../shared/changes'
import { dayKeyFromDate, formatDayTitle, formatTime, formatWeek } from '../../../../shared/date'
import type { Lesson } from '../../../../shared/lessons'
import { isLoaded, stateOf, type DayBucket } from '../../lib/schedule'
import { subjectKey } from '../../lib/subjectColors'
import { axisOf, blocksOf, isLong, weekOf, type Block } from '../../lib/week'
import { useNow } from '../../stores/clock'
import { useSchedule } from '../../stores/schedule'
import { openDay, useIsWide } from '../../stores/view'
import { FreeDays } from './FreeDays'
import { ViewHeading } from './ViewHeading'

/** Minutes per row of the time axis */
const STEP = 5
/** Height of an hour in pixels, before the window scrolls */
const SMALLEST_HOUR = 38
/** Below the names of the days and the lessons that fill a day */
const FIRST_ROW = 3

export function Week({ days, dayKey }: { days: DayBucket[]; dayKey: string }): ReactElement {
  const now = new Date(useNow())
  const isWide = useIsWide()
  const week = weekOf(days, dayKey)
  const isFree = week.every((day) => day.lessons.length === 0)
  const loaded = useSchedule((s) => week.some((day) => isLoaded(s.loaded, day.key)))

  return (
    <section className="week">
      {!isWide && <ViewHeading title={formatWeek(week, now).long} />}
      {/* Next to it the day already says when it goes on */}
      {isFree && !isWide ? (
        <FreeDays
          title={loaded ? 'Keine Termine in dieser Woche' : 'Diese Woche ist nicht geladen'}
          after={week[week.length - 1].key}
        />
      ) : (
        <WeekGrid week={week} dayKey={dayKey} />
      )}
    </section>
  )
}

function WeekGrid({ week, dayKey }: { week: DayBucket[]; dayKey: string }): ReactElement {
  const now = new Date(useNow())
  const today = week.findIndex((day) => day.key === dayKeyFromDate(now))
  const blocks = week.map((day) => blocksOf(day.lessons))
  const axis = axisOf(blocks.flat())
  const rows = axis ? (axis.to - axis.from) / STEP : 1
  const rowAt = (minute: number): number =>
    FIRST_ROW + Math.round((minute - (axis?.from ?? 0)) / STEP)

  // A line every two hours, the last one may only have one left
  const hours = axis
    ? range(axis.from / 60, axis.to / 60)
        .filter((hour) => hour % 2 === 0)
        .map((hour) => ({ hour, span: Math.min(2, axis.to / 60 - hour) }))
    : []
  const nowMinute = now.getHours() * 60 + now.getMinutes()
  const showNow = axis && today >= 0 && nowMinute >= axis.from && nowMinute < axis.to
  // In other weeks there is nothing to tell apart
  const look = (lesson: Lesson): string =>
    lesson.cancelled ? 'cancelled' : today >= 0 ? stateOf(lesson, now.getTime()) : 'later'

  // Free days only make room for others
  const isFree = week.every((day) => day.lessons.length === 0)
  const style = {
    '--rows': rows,
    gridTemplateColumns: `40px ${week
      .map((day) => (isFree || day.lessons.length > 0 ? 'minmax(0, 1fr)' : '54px'))
      .join(' ')}`
  } as CSSProperties

  return (
    <div className="week__scroll">
      <div className="week__grid" style={style}>
        <div className="week__corner" />
        {hours.map(({ hour, span }) => (
          <div
            key={hour}
            className="week__hour"
            style={{
              gridRow: `${rowAt(hour * 60)} / span ${(span * 60) / STEP}`,
              minHeight: span * SMALLEST_HOUR
            }}
          >
            <span>{hour}</span>
          </div>
        ))}

        {week.map((day, i) => (
          <DayColumn
            key={day.key}
            day={day}
            column={i + 2}
            isToday={i === today}
            isSelected={day.key === dayKey}
          />
        ))}
        {week.map((day, i) => (
          <div key={day.key} className="week__long" style={{ gridColumn: i + 2 }}>
            {day.lessons.filter(isLong).map((lesson) => (
              <WeekLesson key={lesson.id} lesson={lesson} dayKey={day.key} look={look(lesson)}>
                <span>
                  {formatTime(lesson.start)}–{formatTime(lesson.end)} <NewMark lesson={lesson} />
                </span>
              </WeekLesson>
            ))}
          </div>
        ))}
        {week.map((day, i) =>
          blocks[i].map((block) => (
            <WeekLesson
              key={block.lesson.id}
              lesson={block.lesson}
              dayKey={day.key}
              look={`${look(block.lesson)}${sizeOf(block)}`}
              style={{
                gridColumn: i + 2,
                gridRow: `${rowAt(block.from)} / ${rowAt(block.to)}`,
                marginLeft: `calc(${(block.lane / block.lanes) * 100}% + 3px)`,
                width: `calc(${100 / block.lanes}% - 6px)`
              }}
            >
              <span>
                {block.lesson.cancelled ? 'Abgesagt' : <b>{block.lesson.room?.number}</b>}{' '}
                <NewMark lesson={block.lesson} />
              </span>
            </WeekLesson>
          ))
        )}
        {showNow && (
          <div
            className="week__now"
            style={{ gridColumn: today + 2, gridRow: rowAt(nowMinute) }}
            aria-hidden="true"
          />
        )}
      </div>
    </div>
  )
}

const range = (from: number, to: number): number[] =>
  Array.from({ length: to - from }, (_, i) => from + i)

/** Two lines need about an hour. What is even shorter must not stretch the whole axis. */
function sizeOf({ from, to }: Block): string {
  if (to - from < 40) return ' week__lesson--line week__lesson--tiny'
  return to - from < 60 ? ' week__lesson--line' : ''
}

type DayColumnProps = { day: DayBucket; column: number; isToday: boolean; isSelected: boolean }

function DayColumn({ day, column, isToday, isSelected }: DayColumnProps): ReactElement {
  const free = day.lessons.length === 0
  const loaded = useSchedule((s) => isLoaded(s.loaded, day.key))
  const title = formatDayTitle(day.date, new Date())
  return (
    <>
      <button
        className={isSelected ? 'week__day week__day--selected' : 'week__day'}
        style={{ gridColumn: column }}
        aria-current={isToday ? 'date' : undefined}
        aria-pressed={isSelected}
        aria-label={free ? `${title}, ${loaded ? 'frei' : 'nicht geladen'}` : title}
        title={title}
        onClick={() => openDay(day.key)}
      >
        {day.date.toLocaleDateString('de-DE', { weekday: 'short' })} <b>{day.date.getDate()}</b>
      </button>
      <div
        className={free ? 'week__column week__column--free' : 'week__column'}
        style={{ gridColumn: column }}
      >
        {free && (loaded ? 'frei' : '–')}
      </div>
    </>
  )
}

/** Only that something is new. The day and the tooltip say what it was before. */
function NewMark({ lesson }: { lesson: Lesson }): ReactElement | null {
  if (!lesson.change || lesson.cancelled) return null
  return <span className="changed">neu</span>
}

type WeekLessonProps = {
  lesson: Lesson
  dayKey: string
  look: string
  style?: CSSProperties
  children: ReactElement
}

function WeekLesson({ lesson, dayKey, look, style, children }: WeekLessonProps): ReactElement {
  const color = useSchedule((s) => s.colors[subjectKey(lesson.subject)])
  const { subject, room, lecturer, change, calendar } = lesson
  const place = room && (room.building ? `${room.number} (${room.building})` : room.number)
  const time = `${formatTime(lesson.start)} bis ${formatTime(lesson.end)}`
  const details = [
    [time, formerTime(change)].filter(Boolean).join(' '),
    subject,
    [place, formerRoom(change)].filter(Boolean).join(' '),
    lecturer,
    lesson.cancelled && 'abgesagt',
    change === 'added' && 'neuer Termin',
    calendar && `aus „${calendar}“`
  ].filter(Boolean)
  const weekday = new Date(lesson.start).toLocaleDateString('de-DE', { weekday: 'long' })

  return (
    <button
      className={`week__lesson subject-${color} week__lesson--${look}`}
      style={style}
      title={details.join('\n')}
      aria-label={[weekday, ...details].join(', ')}
      // The name of the day does the same with fewer stops
      tabIndex={-1}
      onClick={() => openDay(dayKey)}
    >
      <span className="week__subject">{subject}</span>
      {children}
    </button>
  )
}
