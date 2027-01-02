import type { ReactElement } from 'react'
import { dateFromDayKey, formatMonth, formatWeek } from '../../../shared/date'
import { monthKeyOf } from '../lib/month'
import { weekOf } from '../lib/week'
import {
  goRelativeDay,
  goRelativeMonth,
  goRelativeWeek,
  goToday,
  useNow,
  useSchedule,
  useSlide
} from '../stores/schedule'
import { isWaiting, useUpdate } from '../stores/update'
import {
  openPlanner,
  openSearch,
  openSettingsOrUpdate,
  showPeriod,
  useIsWide,
  useNeedsSetup,
  usePeriodInTitle,
  useView
} from '../stores/view'
import { RefreshButton } from './RefreshButton'
import styles from './TopBar.module.css'
import { Button } from './ui/Button'
import { ByWidth } from './ui/Display'
import { Icon } from './ui/Icon'
import { Segments } from './ui/Segments'

export function TopBar(): ReactElement {
  const inSettings = useView((s) => s.view === 'settings')
  const needsSetup = useNeedsSetup()

  return (
    <header className={styles.topbar}>
      {inSettings ? (
        <>
          <Button variant="ghost" onClick={openPlanner}>
            <Icon name="left" />
            {needsSetup ? 'Zurück' : 'Zum Plan'}
          </Button>
          <h1 className={styles.title}>Einstellungen</h1>
        </>
      ) : needsSetup ? (
        <h1 className={styles.title}>TraiNex Desktop</h1>
      ) : (
        <Navigation />
      )}

      <div className={styles.end}>
        {!inSettings && !needsSetup && <PeriodChoice />}
        {!needsSetup && <RefreshButton />}
        {!inSettings && !needsSetup && <SearchButton />}
        <SettingsButton inSettings={inSettings} />
      </div>
    </header>
  )
}

function SearchButton(): ReactElement | null {
  const hasDay = useSchedule((s) => s.selectedDayKey !== null)
  if (!hasDay) return null
  return (
    <Button
      variant="ghost"
      iconOnly
      onClick={openSearch}
      aria-label="Suchen"
      title="Suchen (Strg F)"
      aria-keyshortcuts="Control+F"
    >
      <Icon name="search" />
    </Button>
  )
}

function SettingsButton({ inSettings }: { inSettings: boolean }): ReactElement {
  const marked = useUpdate(isWaiting) && !inSettings
  const name = marked ? 'Einstellungen, neue Version verfügbar' : 'Einstellungen'
  return (
    <Button
      variant="ghost"
      iconOnly
      marked={marked}
      onClick={inSettings ? openPlanner : openSettingsOrUpdate}
      aria-label={name}
      aria-pressed={inSettings}
      title={name}
    >
      <Icon name="settings" />
    </Button>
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
  if (!dayKey) return <h1 className={styles.title}>TraiNex Desktop</h1>

  return (
    <>
      <div className={styles.pager}>
        <Button
          variant="ghost"
          iconOnly
          onClick={() => go(-1)}
          aria-label={back}
          title={isWide ? back : `${back} (←)`}
          aria-keyshortcuts={isWide ? undefined : 'ArrowLeft'}
        >
          <Icon name="left" />
        </Button>
        {isWide && <PeriodTitle dayKey={dayKey} />}
        <Button
          variant="ghost"
          iconOnly
          onClick={() => go(1)}
          aria-label={forward}
          title={isWide ? forward : `${forward} (→)`}
          aria-keyshortcuts={isWide ? undefined : 'ArrowRight'}
        >
          <Icon name="right" />
        </Button>
      </div>
      <Button variant="ghost" onClick={goToday} title="Heute anzeigen (T)" aria-keyshortcuts="T">
        Heute
      </Button>
    </>
  )
}

function PeriodTitle({ dayKey }: { dayKey: string }): ReactElement {
  const days = useSchedule((s) => s.days)
  const now = new Date(useNow())
  const isMonth = usePeriodInTitle() === 'month'
  const week = weekOf(days, dayKey)
  const month = formatMonth(dateFromDayKey(dayKey))
  const title = isMonth ? { long: month, short: month } : formatWeek(week, now)
  const start = isMonth ? monthKeyOf(dayKey) : week[0].key

  const slide = useSlide(start, isMonth ? 'month' : 'week')

  return (
    <h1 className={styles.period}>
      <span key={start} className={slide}>
        <ByWidth {...title} />
      </span>
    </h1>
  )
}

function PeriodChoice(): ReactElement | null {
  const period = usePeriodInTitle()
  const hasDay = useSchedule((s) => s.selectedDayKey !== null)
  const options = useIsWide() ? PERIODS.slice(1) : PERIODS
  if (!hasDay) return null
  return <Segments label="Ansicht" value={period} options={options} onChange={showPeriod} />
}
