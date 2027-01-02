import type { ReactElement } from 'react'
import { daysUntil, dayKeyFromIso, formatTime } from '../../../../shared/date'
import { formatTermineCount } from '../../../../shared/plan/trainexEvent'
import { classes } from '../../lib/dom'
import { nextExams, type ExamAhead } from '../../lib/schedule'
import { useNow, useSchedule } from '../../stores/schedule'
import { useSettings } from '../../stores/settings'
import { openDay } from '../../stores/view'
import { Hint } from '../ui/Display'
import styles from './Exams.module.css'
import { Words } from './LessonParts'

export function Exams(): ReactElement | null {
  const shown = useSettings((s) => s.showExams)
  const days = useSchedule((s) => s.days)
  const exams = nextExams(days, useNow())
  if (!shown || exams.length === 0) return null

  return (
    <section className={styles.exams} aria-labelledby="exams">
      <h3 id="exams">Nächste Klausuren</h3>
      <ul>
        {exams.map((ahead) => (
          <Exam key={ahead.exam.id} {...ahead} />
        ))}
      </ul>
    </section>
  )
}

function Exam({ exam, lessonsLeft }: ExamAhead): ReactElement {
  const { subject, note, start, room } = exam
  const days = daysUntil(start, new Date(useNow()))
  const isSoon = days < 2
  const when = isSoon ? `${days ? 'morgen' : 'heute'}, ${formatTime(start)}` : `in ${days} Tagen`
  const more = isSoon ? room?.number : lessonsLeft > 0 && `noch ${formatTermineCount(lessonsLeft)}`
  return (
    <li>
      <button onClick={() => openDay(dayKeyFromIso(start))}>
        <span>
          <b>
            <Words>{subject}</Words>
          </b>
          {note !== 'Klausur' && <Hint>{note}</Hint>}
        </span>
        <span className={classes(styles.when, isSoon && styles.soon)}>
          {when}
          {more && <Hint>{more}</Hint>}
        </span>
      </button>
    </li>
  )
}
