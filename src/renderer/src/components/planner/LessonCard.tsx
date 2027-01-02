import { useEffect, useId, useRef, useState, type ReactElement } from 'react'
import { formatDuration, formatTime } from '../../../../shared/date'
import { breaksOf, type Lesson } from '../../../../shared/plan/lessons'
import { formerRoom, formerTime } from '../../../../shared/plan/trainexEvent'
import { classes } from '../../lib/dom'
import { isExamAhead } from '../../lib/schedule'
import { useHighlighted, useLessonStyle, useNow } from '../../stores/schedule'
import { editSubject, useView } from '../../stores/view'
import { Progress } from '../ui/Display'
import { Icon } from '../ui/Icon'
import styles from './LessonCard.module.css'
import { Details, Lecturers, Line, Words } from './LessonParts'
import { LessonTasks } from './Tasks'

type Props = {
  lesson: Lesson
  state: 'past' | 'current' | 'next' | 'later'
  editable?: boolean
}

export function LessonCard({ lesson, state, editable }: Props): ReactElement {
  const { name, room, start, end, cancelled, change, calendar } = lesson
  const [oldRoom, oldTime] = [formerRoom(change), formerTime(change)]
  const { description } = lesson.parts[0]
  const colors = useLessonStyle(lesson)
  const [open, setOpen] = useState(false)
  const descriptionId = useId()
  const card = useRef<HTMLLIElement>(null)
  const isMarked = useView((s) => s.marked === lesson.id)
  useEffect(() => {
    if (isMarked) card.current?.scrollIntoView({ block: 'nearest' })
  }, [isMarked])
  const look = classes(
    styles.lesson,
    styles[cancelled ? 'cancelled' : state],
    isExamAhead(lesson, useNow()) && styles.exam,
    useHighlighted(lesson) && 'marked'
  )

  return (
    <li
      ref={card}
      className={look}
      style={colors}
      onContextMenu={editable ? (event) => editSubject(event, lesson) : undefined}
    >
      <div className={styles.time}>
        <b>{formatTime(start)}</b>
        <span>{formatTime(end)}</span>
      </div>
      <div>
        <div className={styles.head}>
          {description ? (
            <button
              className={classes(styles.subject, styles.toggle)}
              aria-expanded={open}
              aria-controls={descriptionId}
              onClick={() => setOpen(!open)}
            >
              <span>
                <Words>{name}</Words>
              </span>
              <Icon name="down" />
            </button>
          ) : (
            <div className={styles.subject}>
              <Words>{name}</Words>
            </div>
          )}
          {editable && (
            <button
              className={styles.edit}
              title="Name und Farbe"
              aria-label={`Name und Farbe von ${name}`}
              onClick={(event) => editSubject(event, lesson)}
            >
              <Icon name="edit" />
            </button>
          )}
        </div>
        <Details lesson={lesson} />
        {cancelled && <div>Abgesagt</div>}
        {change === 'added' && <div className={styles.changed}>Neuer Termin</div>}
        {oldTime && <div className={styles.changed}>{oldTime}</div>}
        {(room || oldRoom) && (
          <div className={styles.room}>
            <Line icon="place">
              <b>{room?.number ?? 'Kein Raum'}</b> {room?.building}{' '}
              {oldRoom && <span className={styles.changed}>{oldRoom}</span>}
            </Line>
          </div>
        )}
        <Lecturers lesson={lesson} />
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
      {editable && <LessonTasks lesson={lesson} />}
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
