import type { ReactElement } from 'react'
import { dateFromDayKey, formatDayLabel } from '../../lib/date'
import type { TrainexEvent } from '../../lib/ics/parseIcs'
import { timelineOf } from '../../lib/schedule'
import { hasTrainexCheckNote } from '../../lib/trainexEvent'
import { useNow } from '../../stores/clock'
import { goRelativeDay } from '../../stores/schedule'
import { EventCard } from './EventCard'
import { SyncNotice } from './SyncNotice'

type Props = { dayKey: string | null; events: TrainexEvent[] }

export function Agenda({ dayKey, events }: Props): ReactElement {
  const timeline = timelineOf(events, useNow())

  return (
    <section className="agenda">
      <div className="agenda__header">
        <div className="agenda__titleWrap">
          <div className="agenda__title">
            {dayKey ? formatDayLabel(dateFromDayKey(dayKey)) : 'Agenda'}
          </div>
          {timeline.currentEventId && (
            <div className="agenda__hint">
              <span className="pill pill--live">{timeline.currentPillText}</span>
            </div>
          )}
          {!timeline.currentEventId && timeline.nextEventId && (
            <div className="agenda__hint">
              <span className="pill pill--next">{timeline.nextPillText}</span>
            </div>
          )}
          {events.some((ev) => hasTrainexCheckNote(ev.description)) && (
            <div className="agenda__hint">Aktuelle Termine immer in TraiNex prüfen.</div>
          )}
        </div>

        <div className="agenda__nav">
          <button className="btn btn--ghost" onClick={() => goRelativeDay(-1)} disabled={!dayKey}>
            ←
          </button>
          <button className="btn btn--ghost" onClick={() => goRelativeDay(1)} disabled={!dayKey}>
            →
          </button>
        </div>
      </div>

      <SyncNotice />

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
        <div className="empty">Keine Termine für diesen Tag.</div>
      )}
    </section>
  )
}
