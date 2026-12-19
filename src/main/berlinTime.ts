export function berlinNowParts(date: Date): {
  year: number
  month: number
  day: number
  hour: number
} {
  const parts = new Intl.DateTimeFormat('de-DE', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false
  }).formatToParts(date)

  const get = (type: string): number => {
    const p = parts.find((x) => x.type === type)?.value ?? '0'
    return Number(p)
  }

  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour')
  }
}

export function inBerlinAutoWindow(date: Date): boolean {
  const { hour } = berlinNowParts(date)
  return hour >= 6 && hour <= 20
}
