import {
  useEffect,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactElement,
  type RefObject
} from 'react'
import { dayKeyFromDate, formatDayTitle, formatTime, formatWeek } from '../../../../shared/date'
import type { Lesson } from '../../../../shared/plan/lessons'
import { formerRoom, formerTime } from '../../../../shared/plan/trainexEvent'
import { classes } from '../../lib/dom'
import { isLoaded, stateOf, type DayBucket } from '../../lib/schedule'
import { axisOf, blocksOf, isLong, weekOf, type Block } from '../../lib/week'
import { useHighlighted, useLessonStyle, useNow, useSchedule } from '../../stores/schedule'
import { editSubject, openDay, useView } from '../../stores/view'
import { Details, Lecturers, Line, Words } from './LessonParts'
import { TaskCount } from './Tasks'
import { Pages } from './ViewParts'
import styles from './Week.module.css'

const STEP = 5
const SMALLEST_HOUR = 38
const FIRST_ROW = 3
// The line of an hour is that much taller than its digits, above and below
const DIGIT_SPACE = 3

export function Week({ days, dayKey }: { days: DayBucket[]; dayKey: string }): ReactElement {
  const now = new Date(useNow())
  const week = weekOf(days, dayKey)
  const isFree = week.every((day) => day.lessons.length === 0)
  const loaded = useSchedule((s) => week.some((day) => isLoaded(s.loaded, day.key)))

  return (
    <Pages
      label="Woche"
      title={formatWeek(week, now).long}
      page={week[0].key}
      free={
        isFree && {
          title: loaded
            ? 'Keine Termine in dieser Woche'
            : 'Für diese Woche sind keine Daten vorhanden',
          after: week[week.length - 1].key
        }
      }
    >
      <WeekGrid week={week} dayKey={dayKey} />
    </Pages>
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

  const hours = axis
    ? range(axis.from / 60, axis.to / 60)
        .filter((hour) => hour % 2 === 0)
        .map((hour) => ({ hour, span: Math.min(2, axis.to / 60 - hour) }))
    : []
  const nowMinute = now.getHours() * 60 + now.getMinutes()
  const showNow = axis && today >= 0 && nowMinute >= axis.from && nowMinute < axis.to
  const look = (lesson: Lesson): string =>
    styles[lesson.cancelled ? 'cancelled' : today >= 0 ? stateOf(lesson, now.getTime()) : 'later']

  const grid = useRef<HTMLDivElement>(null)
  useHoursClearOfNow(grid)

  const isFree = week.every((day) => day.lessons.length === 0)
  const style = {
    '--rows': rows,
    gridTemplateColumns: `40px ${week
      .map((day) => (isFree || day.lessons.length > 0 ? 'minmax(0, 1fr)' : '60px'))
      .join(' ')}`
  } as CSSProperties

  return (
    <div ref={grid} className={styles.grid} style={style}>
      <div className={styles.head}>
        {week.map((day, i) => (
          <DayHead
            key={day.key}
            day={day}
            column={i + 2}
            isToday={i === today}
            isSelected={day.key === dayKey}
          />
        ))}
      </div>
      {hours.map(({ hour, span }) => (
        <div
          key={hour}
          className={styles.hour}
          style={{
            gridRow: `${rowAt(hour * 60)} / span ${(span * 60) / STEP}`,
            minHeight: span * SMALLEST_HOUR
          }}
        >
          <time dateTime={`${String(hour).padStart(2, '0')}:00`}>{hour}</time>
        </div>
      ))}

      {week.map((day, i) => (
        <DayColumn key={day.key} day={day} column={i + 2} />
      ))}
      {week.map((day, i) => (
        <div key={day.key} className={styles.long} style={{ gridColumn: i + 2 }}>
          {day.lessons.filter(isLong).map((lesson) => (
            <WeekLesson key={lesson.id} lesson={lesson} dayKey={day.key} look={look(lesson)} />
          ))}
        </div>
      ))}
      {week.map((day, i) =>
        blocks[i].map((block) => (
          <WeekLesson
            key={block.lesson.id}
            lesson={block.lesson}
            dayKey={day.key}
            look={classes(look(block.lesson), sizeOf(block))}
            style={{
              gridColumn: i + 2,
              gridRow: `${rowAt(block.from)} / ${rowAt(block.to)}`,
              marginLeft: `calc(${(block.lane / block.lanes) * 100}% + 3px)`,
              width: `calc(${100 / block.lanes}% - 6px)`
            }}
          />
        ))
      )}
      {showNow && (
        <div className={styles.now} style={{ gridRow: rowAt(nowMinute) }} aria-hidden="true">
          {formatTime(now.toISOString())}
        </div>
      )}
    </div>
  )
}

/** Hides the number of an hour while the current time would cover it. */
function useHoursClearOfNow(grid: RefObject<HTMLDivElement | null>): void {
  useLayoutEffect(() => {
    const { current } = grid
    if (!current) return
    const watcher = new ResizeObserver(() => {
      const now = current.querySelector(`.${styles.now}`)?.getBoundingClientRect()
      for (const hour of current.querySelectorAll('time')) {
        const { top, bottom } = hour.getBoundingClientRect()
        const isCovered = now && top + DIGIT_SPACE < now.bottom && bottom - DIGIT_SPACE > now.top
        hour.style.visibility = isCovered ? 'hidden' : ''
      }
    })
    watcher.observe(current)
    return () => watcher.disconnect()
  })
}

const range = (from: number, to: number): number[] =>
  Array.from({ length: to - from }, (_, i) => from + i)

const sizeOf = ({ from, to }: Block): string =>
  classes(to - from < 60 && styles.line, to - from < 40 && styles.tiny)

type DayHeadProps = { day: DayBucket; column: number; isToday: boolean; isSelected: boolean }

function DayHead({ day, column, isToday, isSelected }: DayHeadProps): ReactElement {
  const loaded = useSchedule((s) => isLoaded(s.loaded, day.key))
  const title = formatDayTitle(day.date, new Date())
  const free = day.lessons.length === 0
  return (
    <button
      className={classes(styles.day, isSelected && styles.selected)}
      style={{ gridColumn: column }}
      aria-current={isToday ? 'date' : undefined}
      aria-pressed={isSelected}
      aria-label={free ? `${title}, ${loaded ? 'frei' : 'keine Daten'}` : title}
      title={title}
      onClick={() => openDay(day.key)}
    >
      {day.date.toLocaleDateString('de-DE', { weekday: 'short' })} <b>{day.date.getDate()}</b>
    </button>
  )
}

function DayColumn({ day, column }: { day: DayBucket; column: number }): ReactElement {
  const loaded = useSchedule((s) => isLoaded(s.loaded, day.key))
  const free = day.lessons.length === 0
  return (
    <div className={classes(styles.column, free && styles.free)} style={{ gridColumn: column }}>
      {free && (loaded ? 'frei' : '–')}
    </div>
  )
}

type WeekLessonProps = {
  lesson: Lesson
  dayKey: string
  look: string
  style?: CSSProperties
}

function WeekLesson({ lesson, dayKey, look, style }: WeekLessonProps): ReactElement {
  const colors = useLessonStyle(lesson)
  const button = useRef<HTMLButtonElement>(null)
  const isMarked = useView((s) => s.marked === lesson.id)
  const isHighlighted = useHighlighted(lesson)
  useEffect(() => {
    if (isMarked) button.current?.scrollIntoView({ block: 'nearest' })
  }, [isMarked])

  const { name, module, note, room, lecturer, change, calendar, cancelled } = lesson
  const place = room && (room.building ? `${room.number} (${room.building})` : room.number)
  const time = `${formatTime(lesson.start)} bis ${formatTime(lesson.end)}`
  const details = [
    [time, formerTime(change)].filter(Boolean).join(' '),
    name,
    module,
    note,
    [place, formerRoom(change)].filter(Boolean).join(' '),
    lecturer,
    cancelled && 'abgesagt',
    change === 'added' && 'neuer Termin',
    calendar && `aus „${calendar}“`
  ].filter(Boolean)
  const weekday = new Date(lesson.start).toLocaleDateString('de-DE', { weekday: 'long' })

  return (
    <button
      ref={button}
      className={classes(styles.lesson, look, (isMarked || isHighlighted) && 'marked')}
      style={{ ...colors, ...style }}
      title={details.join('\n')}
      aria-label={[weekday, ...details].join(', ')}
      aria-current={isMarked || undefined}
      tabIndex={-1}
      onClick={() => openDay(dayKey)}
      onContextMenu={(event) => editSubject(event, lesson)}
    >
      <span className={styles.subject}>
        <Words>{name}</Words>
      </span>
      <Details lesson={lesson} />
      {isLong(lesson) && (
        <span>
          {formatTime(lesson.start)}–{formatTime(lesson.end)}
        </span>
      )}
      <span className={styles.room}>
        {cancelled
          ? 'Abgesagt'
          : (room || change) && (
              <Line icon="place">
                <b>{room?.number}</b> {change && <span className={styles.changed}>neu</span>}
              </Line>
            )}
      </span>
      <TaskCount lesson={lesson} />
      <Lecturers lesson={lesson} />
    </button>
  )
}
