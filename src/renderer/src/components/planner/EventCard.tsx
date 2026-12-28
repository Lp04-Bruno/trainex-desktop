import type { ReactElement } from 'react'
import { formatTime } from '../../lib/date'
import type { TrainexEvent } from '../../lib/ics/parseIcs'
import { extractProfessor, parseTrainexSummary } from '../../lib/trainexEvent'

type Props = { event: TrainexEvent; state: 'current' | 'next' | null }

export function EventCard({ event, state }: Props): ReactElement {
  const { subject, room } = parseTrainexSummary(event.summary)
  const prof = extractProfessor(event.description)
  const look = state ?? (event.cancelled ? 'cancelled' : null)

  return (
    <div className={look ? `event-card event-card--${look}` : 'event-card'} role="listitem">
      <div className="event-card__time">
        {formatTime(event.start)}–{formatTime(event.end)}
      </div>
      <div className="event-card__body">
        {event.cancelled && <span className="pill pill--tiny">Abgesagt</span>}
        <div className="event-card__title">{prof ? `${subject} — ${prof}` : subject}</div>
        {room && <div className="event-card__location">{room}</div>}
      </div>
    </div>
  )
}
