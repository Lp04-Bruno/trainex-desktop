import { useId, useState, type ReactElement } from 'react'
import { formerRoom, formerTime } from '../../../../shared/changes'
import { formatDuration, formatTime } from '../../../../shared/date'
import { breaksOf, type Lesson } from '../../../../shared/lessons'
import { subjectKey } from '../../lib/subjectColors'
import { useNow } from '../../stores/clock'
import { useSchedule } from '../../stores/schedule'
import { Icon } from '../Icon'

type Props = { lesson: Lesson; state: 'past' | 'current' | 'next' | 'later' }

export function LessonCard({ lesson, state }: Props): ReactElement {
  const { subject, room, lecturer, start, end, cancelled, change, calendar } = lesson
  const [oldRoom, oldTime] = [formerRoom(change), formerTime(change)]
  const { description } = lesson.parts[0]
  const color = useSchedule((s) => s.colors[subjectKey(subject)])
  const [open, setOpen] = useState(false)
  const descriptionId = useId()

  return (
    <li className={`lesson subject-${color} lesson--${cancelled ? 'cancelled' : state}`}>
      <div className="lesson__time">
        <b>{formatTime(start)}</b>
        <span>{formatTime(end)}</span>
      </div>
      <div className="lesson__body">
        {description ? (
          // The whole card can be clicked, see .lesson__toggle
          <button
            className="lesson__subject lesson__toggle"
            aria-expanded={open}
            aria-controls={descriptionId}
            onClick={() => setOpen(!open)}
          >
            {subject}
            <Icon name="down" />
          </button>
        ) : (
          <div className="lesson__subject">{subject}</div>
        )}
        {cancelled && <div>Abgesagt</div>}
        {change === 'added' && <div className="changed">Neuer Termin</div>}
        {oldTime && <div className="changed">{oldTime}</div>}
        {(room || oldRoom) && (
          <div className="lesson__room">
            <b>{room?.number ?? 'Kein Raum'}</b> {room?.building}{' '}
            {oldRoom && <span className="changed">{oldRoom}</span>}
          </div>
        )}
        {lecturer && <div>{lecturer}</div>}
        {calendar && <div>Aus „{calendar}“</div>}
        {breaksOf(lesson).map((pause) => (
          <div key={pause.start}>
            Pause {formatTime(pause.start)} bis {formatTime(pause.end)}
          </div>
        ))}
        {!cancelled && state === 'current' && <Progress lesson={lesson} />}
        {!cancelled && state === 'next' && <Countdown lesson={lesson} />}
        <div id={descriptionId} className="lesson__description" hidden={!open}>
          {description}
        </div>
      </div>
    </li>
  )
}

function Progress({ lesson }: { lesson: Lesson }): ReactElement {
  const now = useNow()
  const [start, end] = [Date.parse(lesson.start), Date.parse(lesson.end)]
  return (
    <>
      <b>noch {formatDuration(end - now)}</b>
      <div className="lesson__progress" aria-hidden="true">
        <div style={{ width: `${((now - start) / (end - start)) * 100}%` }} />
      </div>
    </>
  )
}

function Countdown({ lesson }: { lesson: Lesson }): ReactElement {
  const now = useNow()
  return <b>beginnt in {formatDuration(Date.parse(lesson.start) - now)}</b>
}
