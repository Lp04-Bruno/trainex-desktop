import type { ExportFormat } from '../../shared/api'
import type { TrainexEvent } from '../../shared/plan/trainexEvent'

function csvEscape(value: string): string {
  if (!/[",\n\r]/.test(value)) return value
  return `"${value.replace(/"/g, '""')}"`
}

export const exportText = (events: TrainexEvent[], format: ExportFormat): string =>
  format === 'json' ? JSON.stringify(events, null, 2) : eventsToCsv(events)

export function eventsToCsv(events: TrainexEvent[]): string {
  const header = ['start', 'end', 'summary', 'location', 'description', 'categories']
  const rows = events.map((ev) => {
    const categories = ev.categories?.join(', ') ?? ''
    return [ev.start, ev.end, ev.summary, ev.location ?? '', ev.description ?? '', categories].map(
      csvEscape
    )
  })
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n')
}
