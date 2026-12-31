import type { ComponentProps, ReactElement, ReactNode } from 'react'
import type { Lesson } from '../../../../shared/plan/lessons'
import { isExam } from '../../../../shared/plan/trainexEvent'
import { classes } from '../../lib/dom'
import { Icon } from '../ui/Icon'
import styles from './LessonParts.module.css'

// Windows has no German hyphenation for Chromium, so long subjects would break anywhere.
const BREAKS = new RegExp(
  [
    '(?<=\\p{L}(?:ungs|heits|keits|ions|schafts|täts|betriebs))(?=\\p{L}{4})',
    '(?<=\\p{L}{4})(?=technik|informatik|projekt|programmierung|management|wirtschaft|wissenschaft)',
    '(?<=\\p{L}{4})(?=lehre|wesen|system|entwicklung|verarbeitung|elektronik|mathematik|mechanik)',
    '(?<=\\p{L}{4})(?=veranstaltung|studium|planung|sicherheit|pflicht|modul|seminar)',
    '(?<=\\p{L}{4})(?=[bdfglmnprstvz]ierung)'
  ].join('|'),
  'giu'
)

export function Words({ children }: { children: string }): ReactElement {
  const [first, ...more] = children.split(BREAKS)
  return (
    <>
      {first}
      {more.map((part, i) => (
        <span key={i} className={styles.break}>
          {part}
        </span>
      ))}
    </>
  )
}

export function Details({ lesson: { module, note } }: { lesson: Lesson }): ReactElement {
  return (
    <>
      {module && (
        <span className={styles.module}>
          <Words>{module}</Words>
        </span>
      )}
      {note && (
        <span className={classes(styles.note, isExam(note) && styles.exam)}>
          <Words>{note}</Words>
        </span>
      )}
    </>
  )
}

type LineProps = { icon: ComponentProps<typeof Icon>['name']; children: ReactNode }

export function Line({ icon, children }: LineProps): ReactElement {
  return (
    <span className={styles.line}>
      <Icon name={icon} />
      <span>{children}</span>
    </span>
  )
}

export function Lecturers({ lesson: { lecturer } }: { lesson: Lesson }): ReactElement | null {
  return lecturer ? (
    <span className={styles.lecturers}>
      <Line icon="person">{lecturer}</Line>
    </span>
  ) : null
}
