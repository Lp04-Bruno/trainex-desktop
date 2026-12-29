import { useState, type ReactElement } from 'react'
import { dateFromDayKey, formatMonth, formatWeek } from '../../../shared/date'
import { monthKeyOf } from '../lib/month'
import { weekOf } from '../lib/week'
import { useNow } from '../stores/clock'
import {
  goRelativeDay,
  goRelativeMonth,
  goRelativeWeek,
  goToday,
  useSchedule
} from '../stores/schedule'
import { isWaiting, useUpdate } from '../stores/update'
import {
  openPlanner,
  openSettingsOrUpdate,
  showPeriod,
  useIsWide,
  useNeedsSetup,
  usePeriodInTitle,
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
        <SettingsButton inSettings={inSettings} />
      </div>
    </header>
  )
}

function SettingsButton({ inSettings }: { inSettings: boolean }): ReactElement {
  const marked = useUpdate(isWaiting) && !inSettings
  const name = marked ? 'Einstellungen, neue Version verfügbar' : 'Einstellungen'
  return (
    <button
      className={marked ? 'btn btn--ghost btn--icon btn--marked' : 'btn btn--ghost btn--icon'}
      onClick={inSettings ? openPlanner : openSettingsOrUpdate}
      aria-label={name}
      aria-pressed={inSettings}
      title={name}
    >
      <Icon name="settings" />
    </button>
  )
}

const PERIODS = [
  { value: 'day', label: 'Tag' },
  { value: 'week', label: 'Woche' },
  { value: 'month', label: 'Monat' }
] as const

const ARROWS = {
  day: { go: goRelativeDay, back: 'Vorheriger Tag', forward: 'Nächster Tag' },
  week: { go: goRelativeWeek, back: 'Vorherige Woche', forward: 'Nächste Woche' },
  month: { go: goRelativeMonth, back: 'Vorheriger Monat', forward: 'Nächster Monat' }
}

function Navigation(): ReactElement {
  const dayKey = useSchedule((s) => s.selectedDayKey)
  const isWide = useIsWide()
  const { go, back, forward } = ARROWS[usePeriodInTitle()]
  if (!dayKey) return <h1 className="topbar__title">TraiNex Desktop</h1>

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
        {isWide && <PeriodTitle dayKey={dayKey} />}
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
function PeriodTitle({ dayKey }: { dayKey: string }): ReactElement {
  const days = useSchedule((s) => s.days)
  const now = new Date(useNow())
  const isMonth = usePeriodInTitle() === 'month'
  const week = weekOf(days, dayKey)
  const month = formatMonth(dateFromDayKey(dayKey))
  const title = isMonth ? { long: month, short: month } : formatWeek(week, now)
  const start = isMonth ? monthKeyOf(dayKey) : week[0].key

  // Slides in from the side it was called from
  const [shown, setShown] = useState({ start, isMonth, from: '' })
  if (start !== shown.start) {
    const from = start > shown.start ? 'right' : 'left'
    setShown({ start, isMonth, from: isMonth === shown.isMonth ? from : '' })
  }
  return (
    <h1 className="pager__title">
      <span key={start} className={shown.from && `pager__week pager__week--${shown.from}`}>
        <span className="wide-only">{title.long}</span>
        <span className="narrow-only">{title.short}</span>
      </span>
    </h1>
  )
}

function PeriodChoice(): ReactElement | null {
  const period = usePeriodInTitle()
  const hasDay = useSchedule((s) => s.selectedDayKey !== null)
  // The day is always there in wide windows
  const options = useIsWide() ? PERIODS.slice(1) : PERIODS
  if (!hasDay) return null
  return <Segments label="Ansicht" value={period} options={options} onChange={showPeriod} />
}
