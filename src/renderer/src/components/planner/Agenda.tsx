import type { ReactElement } from 'react'
import type { Lesson } from '../../lib/lessons'
import { timelineOf } from '../../lib/schedule'
import { hasTrainexCheckNote } from '../../lib/trainexEvent'
import { useNow } from '../../stores/clock'
import { LessonCard } from './LessonCard'
import { LoginNotice } from './LoginNotice'

type Props = { dayKey: string | null; lessons: Lesson[] }

export function Agenda({ dayKey, lessons }: Props): ReactElement {
  const timeline = timelineOf(lessons, useNow())

  return (
    <section className="agenda">
      <LoginNotice />

      {lessons.length > 0 && (
        <div className="agenda__header">
          {timeline.currentId && (
            <span className="pill pill--live">{timeline.currentPillText}</span>
          )}
          {!timeline.currentId && timeline.nextId && (
            <span className="pill">{timeline.nextPillText}</span>
          )}
          {lessons.some((l) => hasTrainexCheckNote(l.parts[0].description)) && (
            <div className="agenda__hint">Aktuelle Termine immer in TraiNex prüfen.</div>
          )}
        </div>
      )}

      {lessons.length > 0 ? (
        <div className="event-list" role="list">
          {lessons.map((lesson) => (
            <LessonCard
              key={lesson.id}
              lesson={lesson}
              current={lesson.id === timeline.currentId}
            />
          ))}
        </div>
      ) : (
        dayKey && <div className="empty">Keine Termine für diesen Tag.</div>
      )}
    </section>
  )
}
