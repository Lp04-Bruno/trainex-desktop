import { expect, it } from 'vitest'
import { findChanges, formerRoom, formerTime, withChanges, type LoadedPlan } from './changes'
import { toLessons, type Lesson } from './lessons'
import { parseIcsToEvents } from './parseIcs'

const NOW = new Date('2027-01-11T07:00')

/** One line per entry: "11 08:15 09:45 Recht @ SEM 1.12", the day in January. */
function plan(entries: string, month = '2027-01'): LoadedPlan {
  const lines = entries.trim().split('\n')
  const events = lines.map((line) => {
    const [, day, from, to, subject, room] = line.match(/(\d\d) (\S+) (\S+) (.+?)(?: @ (.+))?$/)!
    const at = (time: string): string => `202701${day}T${time.replace(':', '')}00`
    return [
      'BEGIN:VEVENT',
      `SUMMARY:${[subject, room, 'phwt_trainex'].filter(Boolean).join(' - ')}`,
      `DTSTART:${at(from)}`,
      `DTEND:${at(to)}`,
      `LOCATION:${room ?? ''} - Private Hochschule`,
      'END:VEVENT'
    ].join('\n')
  })
  return {
    month,
    events: parseIcsToEvents(['BEGIN:VCALENDAR', ...events, 'END:VCALENDAR'].join('\n'))
  }
}

/** The plan as it is shown after it was loaded. */
function load(before: LoadedPlan, after: LoadedPlan, now = NOW): LoadedPlan & { news: string[] } {
  const { changed, news } = findChanges(before, after, now)
  return { ...after, events: withChanges(after.events, changed), news: toLessons(news).map(brief) }
}
const brief = ({ start, subject, change }: Lesson): string => {
  const what = typeof change === 'object' ? [formerTime(change), formerRoom(change)] : [change]
  return [new Date(start).getDate(), subject, ...what.filter(Boolean)].join(' ')
}
const marks = ({ events }: LoadedPlan): string[] =>
  toLessons(events)
    .filter((lesson) => lesson.change)
    .map(brief)

const BASE = `
  11 08:15 09:45 Recht @ SEM 1.12
  11 10:00 11:30 Recht @ SEM 1.12
  12 08:15 09:45 Mathe @ SEM 2.04 (H3)
  29 08:15 09:45 Statistik @ SEM 1.01`

it('has nothing to say about the same plan, one that goes on longer or an empty answer', () => {
  const longer = plan(`${BASE}\n30 08:15 09:45 Statistik @ SEM 1.01`)
  expect(marks(load(plan(BASE), plan(BASE)))).toEqual([])
  expect(marks(load(plan(BASE), longer))).toEqual([])
  expect(findChanges(plan(BASE), { month: '2027-01', events: [] }, NOW).changed).toEqual([])
})

it('shows each kind of change until the lesson is over, and announces it only once', () => {
  const after = plan(`
    11 14:00 15:30 Recht @ SEM 1.12
    11 15:45 17:15 Recht @ SEM 1.12
    12 08:15 09:45 Mathe @ SEM 2.04 (H4)
    13 08:15 09:45 Sport`)
  const all = [
    '11 Recht statt 08:15 bis 11:30 Uhr',
    '12 Mathe statt H3',
    '13 Sport added',
    '29 Statistik cancelled'
  ]
  const first = load(plan(BASE), after)
  expect(marks(first)).toEqual(all)
  // The 29th is still more than seven days away
  expect(first.news).toEqual(all.slice(0, 3))

  const second = load(first, after)
  expect(marks(second)).toEqual(all)
  expect(second.news).toEqual([])

  expect(marks(load(second, after, new Date('2027-01-12T10:00')))).toEqual(all.slice(2))
})

it('keeps a lesson that is gone from the plan and notices when it comes back', () => {
  const without = plan(BASE.replace(/.*Mathe.*/, '13 08:15 09:45 Sport'))
  const gone = load(plan(BASE), without)
  expect(toLessons(gone.events).find((l) => l.subject === 'Mathe')).toMatchObject({
    cancelled: true,
    room: { number: 'SEM 2.04' }
  })
  expect(load(gone, plan(BASE)).news).toEqual(['12 Mathe added', '13 Sport cancelled'])
})

it('does not take days for cancelled that the new plan leaves out', () => {
  const nextMonth = { ...plan('29 08:15 09:45 Statistik @ SEM 1.01'), month: '2027-02' }
  expect(marks(load(plan(BASE), nextMonth))).toEqual([])
  expect(marks(load(nextMonth, plan(BASE)))).toEqual([])
})

it('does not mix up parallel groups of a subject', () => {
  const groups = plan(`
    12 08:15 09:45 Labor @ LAB 1
    12 08:15 09:45 Labor @ LAB 2`)
  const after = plan(`
    12 08:15 09:45 Labor @ LAB 2
    12 08:15 09:45 Labor @ LAB 3`)
  expect(marks(load(groups, after))).toEqual(['12 Labor statt LAB 1'])
})
