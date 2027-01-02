import { useEffect, useRef, type ReactElement } from 'react'
import { dayKeyFromIso, daysUntil, formatDayTitle, formatTime } from '../../../shared/date'
import type { Lesson } from '../../../shared/plan/lessons'
import { glanceAt, stateOf } from '../lib/schedule'
import { useLessonStyle, useNow, useSchedule } from '../stores/schedule'
import styles from './Glance.module.css'
import { LessonCard } from './planner/LessonCard'
import { Words } from './planner/LessonParts'
import { Button } from './ui/Button'

export function Glance(): ReactElement {
  const page = useRef<HTMLElement>(null)
  useEffect(() => {
    const fit = new ResizeObserver(
      () => void window.api.fitGlance(Math.ceil(page.current!.getBoundingClientRect().height))
    )
    fit.observe(page.current!)
    return () => fit.disconnect()
  }, [])

  const now = useNow()
  const { first, after } = glanceAt(
    useSchedule((s) => s.days),
    now
  )
  return (
    <div className={styles.scroll}>
      <main ref={page} className={styles.glance}>
        <header>
          <h1>{first.length > 0 ? dayOf(first[0], new Date(now)) : 'Keine weiteren Termine'}</h1>
          <Button variant="link" onClick={() => void window.api.openApp(null)}>
            Öffnen
          </Button>
        </header>
        {first.length > 0 && (
          <ul>
            {first.map((lesson) => (
              <LessonCard key={lesson.id} lesson={lesson} state={cardState(lesson, now)} />
            ))}
            {after.map((lesson) => (
              <Next key={lesson.id} lesson={lesson} withDay={!isSameDay(lesson, first[0])} />
            ))}
          </ul>
        )}
      </main>
    </div>
  )
}

function Next({ lesson, withDay }: { lesson: Lesson; withDay: boolean }): ReactElement {
  const { subject, start, room } = lesson
  const colors = useLessonStyle(lesson)
  const now = new Date(useNow())
  return (
    <li>
      <button
        className={styles.next}
        style={colors}
        onClick={() => void window.api.openApp(dayKeyFromIso(start))}
      >
        <b>
          {withDay && `${shortDay(start, now)} `}
          {formatTime(start)}
        </b>
        <span className={styles.subject}>
          <Words>{subject}</Words>
        </span>
        <span>{room?.number}</span>
      </button>
    </li>
  )
}

const isSameDay = (a: Lesson, b: Lesson): boolean =>
  dayKeyFromIso(a.start) === dayKeyFromIso(b.start)

function cardState(lesson: Lesson, now: number): 'current' | 'next' | 'later' {
  if (stateOf(lesson, now) === 'current') return 'current'
  return daysUntil(lesson.start, new Date(now)) === 0 ? 'next' : 'later'
}

function dayOf({ start }: Lesson, now: Date): string {
  const days = daysUntil(start, now)
  if (days <= 0) return 'Heute'
  return days === 1 ? 'Morgen' : formatDayTitle(new Date(start), now)
}

function shortDay(start: string, now: Date): string {
  const look: Intl.DateTimeFormatOptions =
    daysUntil(start, now) < 7 ? { weekday: 'short' } : { day: '2-digit', month: '2-digit' }
  return new Date(start).toLocaleDateString('de-DE', look)
}
