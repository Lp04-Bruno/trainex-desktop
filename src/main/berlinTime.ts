export function inBerlinAutoWindow(date: Date): boolean {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Berlin',
      hour: '2-digit',
      hourCycle: 'h23'
    }).format(date)
  )
  return hour >= 6 && hour <= 20
}
