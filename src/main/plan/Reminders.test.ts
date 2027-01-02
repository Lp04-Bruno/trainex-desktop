import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Lesson } from '../../shared/plan/lessons'
import { Reminders, type Reminder } from './Reminders'

const at = (day: number, time: string): string => {
  const [hour, minute] = time.split(':').map(Number)
  return new Date(2027, 0, day, hour, minute).toISOString()
}
const lesson = (day: number, time: string, subject: string, more: Partial<Lesson> = {}): Lesson =>
  ({
    subject,
    note: null,
    room: { number: 'SEM 1.15', building: 'Hauptgebäude' },
    start: at(day, time),
    cancelled: false,
    ...more
  }) as Lesson

let lessons: Lesson[]
const settings = { notifyLessons: true, notifyTomorrow: true }
const shown: Reminder[] = []
const titles = (): string[] => shown.splice(0).map(({ title }) => title)

function startAt(day: number, time: string): void {
  vi.setSystemTime(at(day, time))
  const reminders = new Reminders({ current: settings } as never, {
    get current() {
      return { lessons } as never
    }
  })
  reminders.on('due', (reminder) => shown.push(reminder))
  reminders.start()
}
const waitMinutes = (minutes: number): unknown => vi.advanceTimersByTime(minutes * 60_000)

beforeEach(() => {
  vi.useFakeTimers()
  Object.assign(settings, { notifyLessons: true, notifyTomorrow: true })
  shown.length = 0
})
afterEach(() => vi.useRealTimers())

it('reminds once, 15 minutes before every lesson that takes place', () => {
  lessons = [
    lesson(11, '08:15', 'Recht', { note: 'Klausur' }),
    lesson(11, '10:15', 'Mathe', { cancelled: true }),
    lesson(11, '13:00', 'Sport'),
    lesson(11, '13:00', 'Statistik', { room: null })
  ]
  startAt(11, '07:30')
  waitMinutes(29)
  expect(shown).toEqual([])
  waitMinutes(1)
  expect(shown.splice(0)).toEqual([
    { title: 'Recht, Klausur um 08:15 Uhr', body: 'SEM 1.15, Hauptgebäude', dayKey: '2027-01-11' }
  ])
  waitMinutes(24 * 60)
  expect(shown).toEqual([
    {
      title: '2 Termine beginnen gleich',
      body: '13:00 Uhr: Sport, SEM 1.15\n13:00 Uhr: Statistik',
      dayKey: '2027-01-11'
    }
  ])
})

it('looks at tomorrow in the evening, but not before a free day', () => {
  lessons = ['08:15', '10:15', '12:15', '14:15', '16:15'].map((time) => lesson(12, time, 'Recht'))
  startAt(11, '18:00')
  waitMinutes(3 * 24 * 60)
  expect(shown.filter(({ title }) => title.startsWith('Morgen'))).toEqual([
    {
      title: 'Morgen ab 08:15 Uhr',
      body: [
        '08:15 Uhr: Recht, SEM 1.15',
        '10:15 Uhr: Recht, SEM 1.15',
        '12:15 Uhr: Recht, SEM 1.15',
        'und 2 weitere'
      ].join('\n'),
      dayKey: '2027-01-12'
    }
  ])
})

it('makes up after the PC has slept only for what still helps', () => {
  lessons = [
    lesson(11, '08:15', 'Recht'),
    lesson(11, '10:15', 'Mathe'),
    lesson(12, '08:15', 'Sport')
  ]
  startAt(11, '07:00')
  vi.setSystemTime(at(11, '10:05'))
  waitMinutes(1)
  expect(titles()).toEqual(['Mathe um 10:15 Uhr'])
  vi.setSystemTime(at(11, '21:00'))
  waitMinutes(1)
  expect(titles()).toEqual(['Morgen ab 08:15 Uhr'])
  vi.setSystemTime(at(12, '09:00'))
  waitMinutes(1)
  expect(titles()).toEqual([])
})

it('reminds of a lesson again when it is moved, and of nothing when switched off', () => {
  lessons = [lesson(11, '08:15', 'Recht')]
  startAt(11, '07:55')
  waitMinutes(10)
  lessons = [
    lesson(11, '09:15', 'Recht'),
    lesson(11, '12:15', 'Mathe'),
    lesson(12, '08:15', 'Sport')
  ]
  waitMinutes(60)
  expect(titles()).toEqual(['Recht um 08:15 Uhr', 'Recht um 09:15 Uhr'])
  Object.assign(settings, { notifyLessons: false, notifyTomorrow: false })
  waitMinutes(24 * 60)
  expect(titles()).toEqual([])
})
