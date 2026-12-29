import type { ReactElement } from 'react'
import { formatWeek } from '../../../shared/date'
import { weekOf } from '../lib/week'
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
  const now = new Date(useNow())
  const isWide = useIsWide()
  const byWeek = useView((s) => s.period === 'week') || isWide
  if (!dayKey) return <h1 className="topbar__title">TraiNex Desktop</h1>

  const go = byWeek ? goRelativeWeek : goRelativeDay
  const [back, forward] = byWeek
    ? ['Vorherige Woche', 'Nächste Woche']
    : ['Vorheriger Tag', 'Nächster Tag']
  const title = formatWeek(weekOf(days, dayKey), now)
  return (
    <>
      {/* In small windows it stands above the lessons */}
      {isWide && (
        <h1 className="topbar__title">
          <span className="wide-only">{title.long}</span>
          <span className="narrow-only">{title.short}</span>
        </h1>
      )}
      <button
        className="btn btn--ghost btn--icon"
        onClick={() => go(-1)}
        aria-label={back}
        title={isWide ? back : `${back} (←)`}
        aria-keyshortcuts={isWide ? undefined : 'ArrowLeft'}
      >
        <Icon name="left" />
      </button>
      <button
        className="btn btn--ghost btn--icon"
        onClick={() => go(1)}
        aria-label={forward}
        title={isWide ? forward : `${forward} (→)`}
        aria-keyshortcuts={isWide ? undefined : 'ArrowRight'}
      >
        <Icon name="right" />
      </button>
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

function PeriodChoice(): ReactElement | null {
  const period = useView((s) => s.period)
  const hasDay = useSchedule((s) => s.selectedDayKey !== null)
  const isWide = useIsWide()
  if (!hasDay || isWide) return null
  return <Segments label="Ansicht" value={period} options={PERIODS} onChange={showPeriod} />
}
