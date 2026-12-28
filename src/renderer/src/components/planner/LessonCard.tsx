import type { ReactElement } from 'react'
import { formatTime } from '../../lib/date'
import { breaksOf, type Lesson } from '../../lib/lessons'
import { subjectKey } from '../../lib/subjectColors'
import { useSchedule } from '../../stores/schedule'

type Props = { lesson: Lesson; current: boolean }

export function LessonCard({ lesson, current }: Props): ReactElement {
  const { subject, room, lecturer, start, end, cancelled } = lesson
  const color = useSchedule((s) => s.colors[subjectKey(subject)])
  const look = cancelled ? 'lesson--cancelled' : current ? 'lesson--current' : ''

  return (
    <div className={`lesson subject-${color} ${look}`} role="listitem">
      <div className="lesson__time">
        {formatTime(start)}–{formatTime(end)}
      </div>
      <div>
        <div className="lesson__subject">{subject}</div>
        {cancelled && <div className="lesson__more">Abgesagt</div>}
        {room && (
          <div className="lesson__more">
            <b>{room.number}</b> {room.building}
          </div>
        )}
        {lecturer && <div className="lesson__more">{lecturer}</div>}
        {breaksOf(lesson).map((pause) => (
          <div key={pause.start} className="lesson__more">
            Pause {formatTime(pause.start)} bis {formatTime(pause.end)}
          </div>
        ))}
      </div>
    </div>
  )
}
