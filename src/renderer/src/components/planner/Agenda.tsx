import type { ReactElement } from 'react'
import type { TrainexEvent } from '../../lib/ics/parseIcs'
import { timelineOf } from '../../lib/schedule'
import { hasTrainexCheckNote } from '../../lib/trainexEvent'
import { useNow } from '../../stores/clock'
import { EventCard } from './EventCard'
import { LoginNotice } from './LoginNotice'

type Props = { dayKey: string | null; events: TrainexEvent[] }

export function Agenda({ dayKey, events }: Props): ReactElement {
  const timeline = timelineOf(events, useNow())

  return (
    <section className="agenda">
      <LoginNotice />

      {events.length > 0 && (
        <div className="agenda__header">
          {timeline.currentEventId && (
            <span className="pill pill--live">{timeline.currentPillText}</span>
          )}
          {!timeline.currentEventId && timeline.nextEventId && (
            <span className="pill">{timeline.nextPillText}</span>
          )}
          {events.some((ev) => hasTrainexCheckNote(ev.description)) && (
            <div className="agenda__hint">Aktuelle Termine immer in TraiNex prüfen.</div>
          )}
        </div>
      )}

      {events.length > 0 ? (
        <div className="event-list" role="list">
          {events.map((ev) => (
            <EventCard
              key={ev.id}
              event={ev}
              state={
                ev.id === timeline.currentEventId
                  ? 'current'
                  : ev.id === timeline.nextEventId
                    ? 'next'
                    : null
              }
            />
          ))}
        </div>
      ) : (
        dayKey && <div className="empty">Keine Termine für diesen Tag.</div>
      )}
    </section>
  )
}
