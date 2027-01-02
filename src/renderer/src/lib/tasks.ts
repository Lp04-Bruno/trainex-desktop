import type { Task } from '../../../shared/api'
import { addDays, dateFromDayKey, dayKeyFromDate, dayKeyFromIso } from '../../../shared/date'
import type { Lesson } from '../../../shared/plan/lessons'

const dayAfter = (dayKey: string): string => dayKeyFromDate(addDays(dateFromDayKey(dayKey), 1))

/** What is not ticked goes on to the next lesson, what is done stays where it was done. */
export function lessonOf(task: Task, lessons: Lesson[], nowMs: number): Lesson | undefined {
  const seenAt = task.doneAt ?? nowMs
  return lessons.find(
    ({ subject, start, end, cancelled }) =>
      subject === task.subject &&
      !cancelled &&
      dayKeyFromIso(start) >= task.from &&
      Date.parse(end) > seenAt
  )
}

/**
 * During a lesson and after it, a task is for another day. Before it, the task is for this lesson. Then
 * only the day after the lesson before is kept, as this one may still be moved.
 */
export function firstDayFor(lesson: Lesson, lessons: Lesson[], nowMs: number): string {
  const today = dayKeyFromDate(new Date(nowMs))
  if (Date.parse(lesson.start) <= nowMs) return dayAfter(today)
  const day = dayKeyFromIso(lesson.start)
  const before = lessons
    .filter(({ subject, cancelled }) => subject === lesson.subject && !cancelled)
    .map(({ start }) => dayKeyFromIso(start))
    .filter((key) => key >= today && key < day)
    .at(-1)
  return before ? dayAfter(before) : today
}
