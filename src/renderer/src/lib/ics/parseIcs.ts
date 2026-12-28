import ICAL from 'ical.js'

export type TrainexEvent = {
  id: string
  summary: string
  start: string // ISO
  end: string // ISO
  location?: string
  description?: string
  categories?: string[]
  cancelled?: boolean
}

// Recurring events without an end are shown this far ahead
const HORIZON_DAYS = 400
const MAX_OCCURRENCES = 1000

export function parseIcsToEvents(icsText: string, now = new Date()): TrainexEvent[] {
  const lines = toContentLines(icsText)
  // For example a login page that was saved in place of the calendar
  if (!lines.some((line) => /^BEGIN:VCALENDAR$/i.test(line))) return []

  const parsed = ICAL.parse(lines.join('\r\n'))
  const calendars = Array.isArray(parsed[0]) ? parsed : [parsed]
  const events = calendars.flatMap((calendar) => readCalendar(new ICAL.Component(calendar), now))

  events.sort((a, b) => a.start.localeCompare(b.start))
  return withUniqueIds(events)
}

/** Unfolds long lines and drops everything that is not a property, which ical.js would reject. */
function toContentLines(input: string): string[] {
  return input
    .replace(/\r\n?/g, '\n')
    .replace(/\n[ \t]/g, '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => /^[\w-]+(;[^:]*)?:/.test(line))
}

function readCalendar(calendar: ICAL.Component, now: Date): TrainexEvent[] {
  const all = calendar
    .getAllSubcomponents('vevent')
    .filter((c) => c.hasProperty('dtstart') && c.getFirstPropertyValue('summary'))
  const uidOf = (c: ICAL.Component): string => String(c.getFirstPropertyValue('uid') ?? '')

  // A changed date of a series is its own entry with the UID of the series
  const isSeries = (c: ICAL.Component): boolean =>
    !c.hasProperty('recurrence-id') && (c.hasProperty('rrule') || c.hasProperty('rdate'))
  const seriesUids = new Set(all.filter((c) => isSeries(c) && uidOf(c)).map(uidOf))
  const changesSeries = (c: ICAL.Component): boolean =>
    c.hasProperty('recurrence-id') && seriesUids.has(uidOf(c))

  return all
    .filter((c) => !changesSeries(c))
    .flatMap((component) => {
      if (!isSeries(component)) {
        const event = new ICAL.Event(component, { exceptions: [] })
        return [toTrainexEvent(event, event.startDate, event.endDate)]
      }
      const exceptions = all.filter((c) => changesSeries(c) && uidOf(c) === uidOf(component))
      return expandSeries(new ICAL.Event(component, { exceptions }), now)
    })
}

function expandSeries(series: ICAL.Event, now: Date): TrainexEvent[] {
  const horizon = now.getTime() + HORIZON_DAYS * 24 * 60 * 60 * 1000
  const events: TrainexEvent[] = []
  const dates = series.iterator()
  for (let i = 0; i < MAX_OCCURRENCES; i++) {
    const date = dates.next()
    if (!date || date.toJSDate().getTime() > horizon) break
    const { item, startDate, endDate } = series.getOccurrenceDetails(date)
    events.push(toTrainexEvent(item, startDate, endDate))
  }
  return events
}

function toTrainexEvent(event: ICAL.Event, start: ICAL.Time, end: ICAL.Time): TrainexEvent {
  const { component } = event
  const text = (name: string): string | undefined =>
    String(component.getFirstPropertyValue(name) ?? '').trim() || undefined
  const tzid = (name: string): string | undefined =>
    component.getFirstProperty(name)?.getFirstParameter('tzid')
  const categories = component
    .getAllProperties('categories')
    .flatMap((property) => property.getValues().map((value) => String(value).trim()))
    .filter(Boolean)

  return {
    id: '',
    summary: text('summary') ?? '',
    start: toIso(start, tzid('dtstart')),
    end: toIso(end, tzid('dtend') ?? tzid('dtstart')),
    location: text('location'),
    description: text('description'),
    ...(categories.length > 0 ? { categories } : {}),
    ...(text('status')?.toUpperCase() === 'CANCELLED' ? { cancelled: true } : {})
  }
}

function toIso(time: ICAL.Time, tzid: string | undefined): string {
  // ical.js knows UTC and the zones described in the file; other zones only have a name
  if (tzid && !time.isDate && time.zone === ICAL.Timezone.localTimezone) {
    const wall = Date.UTC(time.year, time.month - 1, time.day, time.hour, time.minute, time.second)
    const utc = wallTimeToUtc(wall, tzid)
    if (utc !== null) return new Date(utc).toISOString()
  }
  return time.toJSDate().toISOString()
}

/** Null for names the system does not know; those times are read as local time. */
function wallTimeToUtc(wall: number, timeZone: string): number | null {
  try {
    const format = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric'
    })
    const offset = (utc: number): number => {
      const parts = Object.fromEntries(
        format.formatToParts(utc).map((part) => [part.type, Number(part.value)])
      )
      const { year, month, day, hour, minute, second } = parts
      return Date.UTC(year, month - 1, day, hour, minute, second) - utc
    }
    // The second step corrects times close to a clock change
    return wall - offset(wall - offset(wall))
  } catch {
    return null
  }
}

/** Stable across refreshes; identical events are told apart by their position. */
function withUniqueIds(events: TrainexEvent[]): TrainexEvent[] {
  const seen = new Map<string, number>()
  return events.map((event) => {
    const base = makeId(event.summary, event.start, event.end, event.location ?? '')
    const count = (seen.get(base) ?? 0) + 1
    seen.set(base, count)
    return { ...event, id: count === 1 ? base : `${base}_${count}` }
  })
}

function makeId(summary: string, startIso: string, endIso: string, location: string): string {
  const base = `${summary}|${startIso}|${endIso}|${location}`
  let h = 0
  for (let i = 0; i < base.length; i++) {
    h = (h * 31 + base.charCodeAt(i)) >>> 0
  }
  return `evt_${h.toString(16)}`
}
