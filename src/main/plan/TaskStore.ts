import { randomUUID } from 'crypto'
import { join } from 'path'
import { z } from 'zod'
import type { NewTask, Task } from '../../shared/api'
import { deleteFile, readJson, replaceFile } from '../files'

const tasksSchema: z.ZodType<Task[]> = z.array(
  z.object({
    id: z.string(),
    subject: z.string(),
    text: z.string(),
    from: z.iso.date(),
    createdAt: z.number(),
    doneAt: z.number().nullable()
  })
)

const KEEP_DONE_MS = 30 * 86_400_000

export class TaskStore {
  private readonly path: string
  private tasks: Task[] | null = null

  constructor(dir: string) {
    this.path = join(dir, 'tasks.json')
  }

  get current(): Task[] {
    this.tasks ??= readJson(this.path, (saved) => tasksSchema.parse(saved)) ?? []
    return this.tasks
  }

  add(task: NewTask): Task[] {
    const added = { ...task, id: randomUUID(), createdAt: Date.now(), doneAt: null }
    return this.write([...this.current, added])
  }

  tick(id: string, done: boolean): Task[] {
    const doneAt = done ? Date.now() : null
    return this.write(this.current.map((task) => (task.id === id ? { ...task, doneAt } : task)))
  }

  remove(id: string): Task[] {
    return this.write(this.current.filter((task) => task.id !== id))
  }

  delete(): void {
    deleteFile(this.path)
    this.tasks = null
  }

  private write(tasks: Task[]): Task[] {
    const kept = tasks.filter(({ doneAt }) => !doneAt || Date.now() - doneAt < KEEP_DONE_MS)
    replaceFile(this.path, JSON.stringify(kept, null, 2))
    this.tasks = kept
    return kept
  }
}
