import type { ReactElement } from 'react'
import { dateFromDayKey, formatDayShort, formatDayTitle } from '../lib/date'
import { useNow } from '../stores/clock'
import { goRelativeDay, goToday, useSchedule } from '../stores/schedule'
import { openPlanner, openSettings, useView } from '../stores/view'
import { Icon } from './Icon'
import { RefreshButton } from './RefreshButton'

/** Stands in the title bar of the window, next to the window buttons that Windows draws. */
export function TopBar(): ReactElement {
  const inSettings = useView((s) => s.view === 'settings')

  return (
    <header className="topbar">
      {inSettings ? (
        <>
          <button className="btn btn--ghost" onClick={openPlanner}>
            <Icon name="left" />
            Zum Plan
          </button>
          <h1 className="topbar__title">Einstellungen</h1>
        </>
      ) : (
        <DayNavigation />
      )}

      <div className="topbar__end">
        <RefreshButton />
        <button
          className="btn btn--ghost btn--icon"
          onClick={inSettings ? openPlanner : openSettings}
          aria-label="Einstellungen"
          aria-pressed={inSettings}
          title="Einstellungen"
        >
          <Icon name="settings" />
        </button>
      </div>
    </header>
  )
}

function DayNavigation(): ReactElement {
  const dayKey = useSchedule((s) => s.selectedDayKey)
  const now = useNow()
  if (!dayKey) return <h1 className="topbar__title">TraiNex Desktop</h1>

  const day = dateFromDayKey(dayKey)
  return (
    <>
      <h1 className="topbar__title">
        <span className="wide-only">{formatDayTitle(day, new Date(now))}</span>
        <span className="narrow-only">{formatDayShort(day)}</span>
      </h1>
      <button
        className="btn btn--ghost btn--icon"
        onClick={() => goRelativeDay(-1)}
        aria-label="Vorheriger Tag"
        title="Vorheriger Tag"
      >
        <Icon name="left" />
      </button>
      <button
        className="btn btn--ghost btn--icon"
        onClick={() => goRelativeDay(1)}
        aria-label="Nächster Tag"
        title="Nächster Tag"
      >
        <Icon name="right" />
      </button>
      <button className="btn btn--ghost" onClick={goToday}>
        Heute
      </button>
    </>
  )
}
