import { create } from 'zustand'
import type { Task } from '../../../shared/api'
import { dayKeyFromDate, formatDayShort } from '../../../shared/date'
import type { Lesson } from '../../../shared/plan/lessons'
import { firstDayFor, lessonOf } from '../lib/tasks'
import { useNow, useSchedule } from './schedule'
import { useSettings } from './settings'
import { showToast } from './toast'

const useTasks = create<{ tasks: Task[] }>(() => ({ tasks: [] }))

const allLessons = (): Lesson[] => useSchedule.getState().days.flatMap((day) => day.lessons)

export const loadTasks = async (): Promise<void> =>
  useTasks.setState({ tasks: await window.api.getTasks() })

/** Undefined stands for the tasks whose subject has no further lesson. */
export function useTasksOf(lesson: Lesson | undefined): Task[] {
  const shown = useSettings((s) => s.showTasks)
  const days = useSchedule((s) => s.days)
  const now = useNow()
  const { tasks } = useTasks()
  if (!shown) return []
  const lessons = days.flatMap((day) => day.lessons)
  return tasks.filter((task) => {
    if (lesson && lesson.subject !== task.subject) return false
    return lessonOf(task, lessons, now)?.id === lesson?.id
  })
}

async function change(request: Promise<Task[]>): Promise<Task[] | null> {
  try {
    const tasks = await request
    useTasks.setState({ tasks })
    return tasks
  } catch (e) {
    console.error(e)
    showToast('error', 'Die Aufgabe konnte nicht gespeichert werden.')
    return null
  }
}

export async function addTask(lesson: Lesson, text: string): Promise<boolean> {
  const { subject } = lesson
  const from = firstDayFor(lesson, allLessons(), Date.now())
  const added = (await change(window.api.addTask({ subject, text, from })))?.at(-1)
  if (!added) return false
  const due = lessonOf(added, allLessons(), Date.now())
  if (!due) {
    showToast('success', 'Notiert. Bisher gibt es keinen weiteren Termin dafür.')
  } else if (due.id !== lesson.id) {
    const day = formatDayShort(new Date(due.start))
    showToast('success', `Notiert, steht am ${day} beim nächsten Termin.`)
  }
  return true
}

export const tickTask = (id: string, done: boolean): Promise<unknown> =>
  change(window.api.tickTask({ id, done }))

export const removeTask = (id: string): Promise<unknown> => change(window.api.removeTask(id))

export const isFromToday = (at: number, now: number): boolean =>
  dayKeyFromDate(new Date(at)) === dayKeyFromDate(new Date(now))
