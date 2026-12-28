import type { ReactElement } from 'react'
import { usePeriod } from '../stores/period'
import { goRelativeDay, goToday, useSchedule } from '../stores/schedule'
import { openPlanner, openSettings, showPeriod, useView } from '../stores/view'
import { Icon } from './Icon'
import { RefreshButton } from './RefreshButton'
import { Segments } from './Segments'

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
        <Navigation />
      )}

      <div className="topbar__end">
        {!inSettings && <PeriodChoice />}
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

const PERIODS = [
  { value: 'day', label: 'Tag' },
  { value: 'week', label: 'Woche' }
] as const

function Navigation(): ReactElement {
  const inWeek = useView((s) => s.period === 'week')
  const period = usePeriod()
  if (!period) return <h1 className="topbar__title">TraiNex Desktop</h1>

  const [step, back, forward] = inWeek
    ? [7, 'Vorherige Woche', 'Nächste Woche']
    : [1, 'Vorheriger Tag', 'Nächster Tag']
  return (
    <>
      <h1 className="topbar__title topbar__title--period">
        <span className="wide-only">{period.long}</span>
        <span className="narrow-only">{period.short}</span>
      </h1>
      <button
        className="btn btn--ghost btn--icon"
        onClick={() => goRelativeDay(-step)}
        aria-label={back}
        title={back}
      >
        <Icon name="left" />
      </button>
      <button
        className="btn btn--ghost btn--icon"
        onClick={() => goRelativeDay(step)}
        aria-label={forward}
        title={forward}
      >
        <Icon name="right" />
      </button>
      <button className="btn btn--ghost" onClick={goToday}>
        Heute
      </button>
    </>
  )
}

function PeriodChoice(): ReactElement | null {
  const period = useView((s) => s.period)
  const hasDay = useSchedule((s) => s.selectedDayKey !== null)
  if (!hasDay) return null
  return <Segments label="Ansicht" value={period} options={PERIODS} onChange={showPeriod} />
}
