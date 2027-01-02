import { useState, type ReactElement } from 'react'
import type { Task } from '../../../../shared/api'
import { dayKeyFromDate, dayKeyFromIso } from '../../../../shared/date'
import type { Lesson } from '../../../../shared/plan/lessons'
import { classes } from '../../lib/dom'
import { useNow, useSchedule } from '../../stores/schedule'
import { useSettings } from '../../stores/settings'
import { addTask, isFromToday, removeTask, tickTask, useTasksOf } from '../../stores/tasks'
import { CloseButton } from '../ui/Button'
import { Hint } from '../ui/Display'
import { Checkbox } from '../ui/Form'
import { Line } from './LessonParts'
import styles from './Tasks.module.css'

export function LessonTasks({ lesson }: { lesson: Lesson }): ReactElement | null {
  const shown = useSettings((s) => s.showTasks)
  const tasks = useTasksOf(lesson)
  const today = dayKeyFromDate(new Date(useNow()))
  const canAdd = shown && !lesson.cancelled && dayKeyFromIso(lesson.start) >= today
  if (!canAdd && tasks.length === 0) return null
  return (
    <div className={styles.tasks}>
      <TaskList tasks={tasks} />
      {canAdd && <NewTask lesson={lesson} />}
    </div>
  )
}

export function TasksWithoutLesson(): ReactElement | null {
  const now = useNow()
  const open = useTasksOf(undefined).filter(({ doneAt }) => !doneAt || isFromToday(doneAt, now))
  if (open.length === 0) return null
  return (
    <section className={styles.without} aria-labelledby="without">
      <h3 id="without">Aufgaben ohne weiteren Termin</h3>
      <TaskList tasks={open} withSubject />
    </section>
  )
}

export function TaskCount({ lesson }: { lesson: Lesson }): ReactElement | null {
  const open = useTasksOf(lesson).filter(({ doneAt }) => !doneAt).length
  if (open === 0) return null
  return (
    <Line icon="task">
      <b>{open === 1 ? '1 Aufgabe' : `${open} Aufgaben`}</b>
    </Line>
  )
}

function TaskList(props: { tasks: Task[]; withSubject?: boolean }): ReactElement | null {
  const { tasks, withSubject } = props
  const subjects = useSchedule((s) => s.subjects)
  const now = useNow()
  if (tasks.length === 0) return null
  return (
    <ul>
      {tasks.map(({ id, subject, text, createdAt, doneAt }) => (
        <li key={id}>
          <Checkbox checked={doneAt !== null} onChange={(done) => void tickTask(id, done)}>
            <span className={classes(doneAt !== null && styles.done)}>{text}</span>{' '}
            {withSubject && <Hint>{subjects[subject]?.name ?? subject}</Hint>}
            {!withSubject && !isFromToday(createdAt, now) && (
              <Hint>vom {new Date(createdAt).toLocaleDateString('de-DE', SHORT)}</Hint>
            )}
          </Checkbox>
          <CloseButton
            title="Löschen"
            aria-label={`„${text}“ löschen`}
            onClick={() => void removeTask(id)}
          />
        </li>
      ))}
    </ul>
  )
}

const SHORT = { day: 'numeric', month: 'numeric' } as const

function NewTask({ lesson }: { lesson: Lesson }): ReactElement {
  const [text, setText] = useState('')
  const isAhead = Date.parse(lesson.start) > useNow()
  const add = async (): Promise<void> => {
    const wanted = text.trim()
    if (!wanted) return
    setText('')
    if (!(await addTask(lesson, wanted))) setText(wanted)
  }
  return (
    <input
      className={styles.add}
      aria-label={`Neue Aufgabe für ${lesson.name}`}
      placeholder={isAhead ? 'Aufgabe bis dahin …' : 'Bis zum nächsten Mal …'}
      maxLength={500}
      value={text}
      onChange={(event) => setText(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') void add()
      }}
      onBlur={() => void add()}
    />
  )
}
