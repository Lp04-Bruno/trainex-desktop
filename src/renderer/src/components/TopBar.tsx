import { useState, type ReactElement } from 'react'
import { formatWeek } from '../../../shared/date'
import { weekOf } from '../lib/week'
import type { DayBucket } from '../lib/schedule'
import { useNow } from '../stores/clock'
import { goRelativeDay, goRelativeWeek, goToday, useSchedule } from '../stores/schedule'
import {
  openPlanner,
  openSettings,
  showPeriod,
  useIsWide,
  useNeedsSetup,
  useView
} from '../stores/view'
import { Icon } from './Icon'
import { RefreshButton } from './RefreshButton'
import { Segments } from './Segments'

/** Stands in the title bar of the window, next to the window buttons that Windows draws. */
export function TopBar(): ReactElement {
  const inSettings = useView((s) => s.view === 'settings')
  const needsSetup = useNeedsSetup()

  return (
    <header className="topbar">
      {inSettings ? (
        <>
          <button className="btn btn--ghost" onClick={openPlanner}>
            <Icon name="left" />
            {needsSetup ? 'Zurück' : 'Zum Plan'}
          </button>
          <h1 className="topbar__title">Einstellungen</h1>
        </>
      ) : needsSetup ? (
        <h1 className="topbar__title">TraiNex Desktop</h1>
      ) : (
        <Navigation />
      )}

      <div className="topbar__end">
        {!inSettings && !needsSetup && <PeriodChoice />}
        {!needsSetup && <RefreshButton />}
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
  const days = useSchedule((s) => s.days)
  const dayKey = useSchedule((s) => s.selectedDayKey)
  const isWide = useIsWide()
  const byWeek = useView((s) => s.period === 'week') || isWide
  if (!dayKey) return <h1 className="topbar__title">TraiNex Desktop</h1>

  const go = byWeek ? goRelativeWeek : goRelativeDay
  const [back, forward] = byWeek
    ? ['Vorherige Woche', 'Nächste Woche']
    : ['Vorheriger Tag', 'Nächster Tag']
  return (
    <>
      <div className="pager">
        <button
          className="btn btn--ghost btn--icon"
          onClick={() => go(-1)}
          aria-label={back}
          title={isWide ? back : `${back} (←)`}
          aria-keyshortcuts={isWide ? undefined : 'ArrowLeft'}
        >
          <Icon name="left" />
        </button>
        {/* In small windows it stands above the lessons */}
        {isWide && <WeekTitle week={weekOf(days, dayKey)} />}
        <button
          className="btn btn--ghost btn--icon"
          onClick={() => go(1)}
          aria-label={forward}
          title={isWide ? forward : `${forward} (→)`}
          aria-keyshortcuts={isWide ? undefined : 'ArrowRight'}
        >
          <Icon name="right" />
        </button>
      </div>
      <button
        className="btn btn--ghost"
        onClick={goToday}
        title="Zu heute springen (T)"
        aria-keyshortcuts="T"
      >
        Heute
      </button>
    </>
  )
}

/** Between the arrows in a place of a fixed width, so that they stay where they are. */
function WeekTitle({ week }: { week: DayBucket[] }): ReactElement {
  const title = formatWeek(week, new Date(useNow()))
  const monday = week[0].key
  // Slides in from the side it was called from
  const [shown, setShown] = useState({ monday, from: '' })
  if (monday !== shown.monday) {
    setShown({ monday, from: monday > shown.monday ? 'right' : 'left' })
  }
  return (
    <h1 className="pager__title">
      <span key={monday} className={shown.from && `pager__week pager__week--${shown.from}`}>
        <span className="wide-only">{title.long}</span>
        <span className="narrow-only">{title.short}</span>
      </span>
    </h1>
  )
}

function PeriodChoice(): ReactElement | null {
  const period = useView((s) => s.period)
  const hasDay = useSchedule((s) => s.selectedDayKey !== null)
  const isWide = useIsWide()
  if (!hasDay || isWide) return null
  return <Segments label="Ansicht" value={period} options={PERIODS} onChange={showPeriod} />
}
