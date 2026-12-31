import { useId, useState, type ReactElement } from 'react'
import { formatDuration, formatTime } from '../../../../shared/date'
import { breaksOf, type Lesson } from '../../../../shared/plan/lessons'
import { formerRoom, formerTime } from '../../../../shared/plan/trainexEvent'
import { classes } from '../../lib/dom'
import { useNow, useSubjectStyle } from '../../stores/schedule'
import { Progress } from '../ui/Display'
import { Icon } from '../ui/Icon'
import styles from './LessonCard.module.css'

type Props = { lesson: Lesson; state: 'past' | 'current' | 'next' | 'later' }

export function LessonCard({ lesson, state }: Props): ReactElement {
  const { subject, room, lecturer, start, end, cancelled, change, calendar } = lesson
  const [oldRoom, oldTime] = [formerRoom(change), formerTime(change)]
  const { description } = lesson.parts[0]
  const colors = useSubjectStyle(subject)
  const [open, setOpen] = useState(false)
  const descriptionId = useId()

  return (
    <li className={classes(styles.lesson, styles[cancelled ? 'cancelled' : state])} style={colors}>
      <div className={styles.time}>
        <b>{formatTime(start)}</b>
        <span>{formatTime(end)}</span>
      </div>
      <div>
        {description ? (
          <button
            className={classes(styles.subject, styles.toggle)}
            aria-expanded={open}
            aria-controls={descriptionId}
            onClick={() => setOpen(!open)}
          >
            {subject}
            <Icon name="down" />
          </button>
        ) : (
          <div className={styles.subject}>{subject}</div>
        )}
        {cancelled && <div>Abgesagt</div>}
        {change === 'added' && <div className={styles.changed}>Neuer Termin</div>}
        {oldTime && <div className={styles.changed}>{oldTime}</div>}
        {(room || oldRoom) && (
          <div className={styles.room}>
            <b>{room?.number ?? 'Kein Raum'}</b> {room?.building}{' '}
            {oldRoom && <span className={styles.changed}>{oldRoom}</span>}
          </div>
        )}
        {lecturer && <div>{lecturer}</div>}
        {calendar && <div>Aus „{calendar}“</div>}
        {breaksOf(lesson).map((pause) => (
          <div key={pause.start}>
            Pause {formatTime(pause.start)} bis {formatTime(pause.end)}
          </div>
        ))}
        {!cancelled && state === 'current' && <Remaining lesson={lesson} />}
        {!cancelled && state === 'next' && <Countdown lesson={lesson} />}
        <div id={descriptionId} className={styles.description} hidden={!open}>
          {description}
        </div>
      </div>
    </li>
  )
}

function Remaining({ lesson }: { lesson: Lesson }): ReactElement {
  const now = useNow()
  const [start, end] = [Date.parse(lesson.start), Date.parse(lesson.end)]
  return (
    <>
      <b>noch {formatDuration(end - now)}</b>
      <div className={styles.progress} aria-hidden="true">
        <Progress percent={((now - start) / (end - start)) * 100} />
      </div>
    </>
  )
}

function Countdown({ lesson }: { lesson: Lesson }): ReactElement {
  const now = useNow()
  return <b>beginnt in {formatDuration(Date.parse(lesson.start) - now)}</b>
}
