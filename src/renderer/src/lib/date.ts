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

export function formatDayLabel(date: Date): string {
  return date.toLocaleDateString('de-DE', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  })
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

/** When the shown schedule was saved, such as "heute, 14:05" or "Sa., 19.12., 18:05". */
export function formatSavedAt(savedAtMs: number, now: Date): string {
  const saved = new Date(savedAtMs)
  const time = formatTime(saved.toISOString())
  const key = dayKeyFromDate(saved)
  if (key === dayKeyFromDate(now)) return `heute, ${time}`
  if (key === dayKeyFromDate(addDays(now, -1))) return `gestern, ${time}`
  return `${formatDayShort(saved)}, ${time}`
}

/** The same for a button: today only the time, and without the time once space is short. */
export function formatAge(savedAtMs: number, now: Date): { long: string; short: string } {
  const long = formatSavedAt(savedAtMs, now).replace('heute, ', '')
  return { long, short: long.replace(/, \d\d:\d\d$/, '') }
}

function minutesCeil(diffMs: number): number {
  return Math.max(0, Math.ceil(diffMs / 60_000))
}

export function formatRelativeInGerman(diffMs: number): string {
  const totalMin = minutesCeil(diffMs)
  if (totalMin <= 0) return 'jetzt'

  if (totalMin < 60) {
    return totalMin === 1 ? 'in 1 min' : `in ${totalMin} min`
  }

  const hours = Math.floor(totalMin / 60)
  const mins = totalMin % 60

  if (hours < 24) {
    if (hours < 6 && mins !== 0) {
      return `in ${hours} h ${mins} min`
    }
    return hours === 1 ? 'in 1 h' : `in ${hours} h`
  }

  const days = Math.ceil(totalMin / (60 * 24))
  return days === 1 ? 'in 1 Tag' : `in ${days} Tagen`
}
