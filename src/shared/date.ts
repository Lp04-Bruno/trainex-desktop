export function dayKeyFromIso(iso: string): string {
  const d = new Date(iso)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function dayKeyFromDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function dateFromDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map((n) => Number(n))
  return new Date(y, m - 1, d)
}

/** "Montag, 28. Dezember", with the year if it is not the current one. */
export function formatDayTitle(date: Date, now: Date): string {
  return date.toLocaleDateString('de-DE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric'
  })
}

/** "28. Dezember" */
export function formatDayAndMonth(date: Date): string {
  return date.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })
}

/** "11. bis 15. Januar" or "28. Dez. bis 1. Jan. 2027", in short "28.12. bis 01.01." */
export function formatWeek(week: { date: Date }[], now: Date): { long: string; short: string } {
  const [from, to] = [week[0].date, week[week.length - 1].date]
  const sameMonth = from.getMonth() === to.getMonth()
  const month = sameMonth ? 'long' : 'short'
  const day = (date: Date): string => date.toLocaleDateString('de-DE', { day: 'numeric', month })
  const start = sameMonth ? `${from.getDate()}.` : day(from)
  const year = to.getFullYear() === now.getFullYear() ? '' : ` ${to.getFullYear()}`
  const short = (date: Date): string => formatDayShort(date).split(', ')[1]
  return {
    long: `${start} bis ${day(to)}${year}`,
    short: `${short(from)} bis ${short(to)}`
  }
}

/** "Januar 2027" */
export function formatMonth(date: Date): string {
  return date.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })
}

/** "Mo., 28.12." */
export function formatDayShort(date: Date): string {
  return date.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('de-DE', {
    hour: '2-digit',
    minute: '2-digit'
  })
}

export function addDays(date: Date, deltaDays: number): Date {
  const d = new Date(date)
  d.setDate(d.getDate() + deltaDays)
  return d
}

export function formatStamp(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${y}${m}${day}-${hh}${mm}`
}

/** Today if it has events, else the next day with events, else the last one. */
export function pickDayKey(dayKeys: string[], todayKey: string): string | null {
  const sorted = [...new Set(dayKeys)].sort()
  return sorted.find((key) => key >= todayKey) ?? sorted.at(-1) ?? null
}

/**
 * The day to show once a schedule is replaced: the one the user has chosen, or today. A day the app
 * had picked itself makes room, since an old schedule may have ended before today.
 */
export function keepDayKey(
  shown: string,
  dayKeys: { before: string[]; after: string[] },
  todayKey: string
): string {
  const picked = shown !== todayKey && shown === pickDayKey(dayKeys.before, todayKey)
  return (picked && pickDayKey(dayKeys.after, todayKey)) || shown
}

/** When the shown schedule was saved, such as "heute, 14:05" or "Sa., 19.12., 18:05". */
export function formatSavedAt(savedAtMs: number, now: Date): string {
  const saved = new Date(savedAtMs)
  const time = formatTime(saved.toISOString())
  const key = dayKeyFromDate(saved)
  if (key === dayKeyFromDate(now)) return `heute, ${time}`
  if (key === dayKeyFromDate(addDays(now, -1))) return `gestern, ${time}`
  return `${formatDayShort(saved)}, ${time}`
}

/** The same for a button: today only the time, and once space is short only time or day. */
export function formatAge(savedAtMs: number, now: Date): { long: string; short: string } {
  const long = formatSavedAt(savedAtMs, now).replace('heute, ', '')
  return { long, short: long.replace(/^\D+, (?=\d+\.)|, \d\d:\d\d$/g, '') }
}

/** "50 min", "1 h 15 min", "2 h", rounded up to full minutes. */
export function formatDuration(ms: number): string {
  const total = Math.max(1, Math.ceil(ms / 60_000))
  const [hours, minutes] = [Math.floor(total / 60), total % 60]
  return [hours && `${hours} h`, minutes && `${minutes} min`].filter(Boolean).join(' ')
}
