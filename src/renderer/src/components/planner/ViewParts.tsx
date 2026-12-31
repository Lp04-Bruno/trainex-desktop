import type { ReactElement, ReactNode } from 'react'
import {
  dayKeyFromIso,
  formatDayAndMonth,
  formatDayTitle,
  formatTime
} from '../../../../shared/date'
import { classes } from '../../lib/dom'
import { nextLessonAfter } from '../../lib/schedule'
import { hasPlan, selectDay, useNow, useSchedule, useSlide } from '../../stores/schedule'
import { isSignedIn, useSettings } from '../../stores/settings'
import { reload, useSync } from '../../stores/sync'
import { openSettings, showArea, useIsWide } from '../../stores/view'
import { Button } from '../ui/Button'
import styles from './ViewParts.module.css'

type HeadingProps = { title: string; isToday?: boolean }

export function ViewHeading({ title, isToday }: HeadingProps): ReactElement {
  const Heading = useIsWide() ? 'h2' : 'h1'
  return (
    <div className={styles.heading}>
      <Heading>{title}</Heading>
      {isToday && <span>Heute</span>}
    </div>
  )
}

function Empty({ children }: { children: ReactNode }): ReactElement {
  return <div className={styles.empty}>{children}</div>
}

export function FreeDays({ title, after }: { title: string; after: string }): ReactElement {
  const days = useSchedule((s) => s.days)
  const planned = useSchedule(hasPlan)
  const now = useNow()
  const next = nextLessonAfter(days, after)

  return (
    <Empty>
      <b>{title}</b>
      {next ? (
        <>
          <div>
            Weiter geht es am {formatDayTitle(new Date(next.start), new Date(now))}, um{' '}
            {formatTime(next.start)} Uhr mit {next.subject}
            {next.note && ` (${next.note})`}
            {next.room && (
              <>
                {' '}
                in <b>{next.room.number}</b>
              </>
            )}
            .
          </div>
          <Button variant="ghost" onClick={() => selectDay(dayKeyFromIso(next.start))}>
            Zum {formatDayAndMonth(new Date(next.start))}
          </Button>
        </>
      ) : (
        <div>
          {planned
            ? 'In TraiNex sind noch keine weiteren Termine eingetragen.'
            : 'Danach sind keine weiteren Termine eingetragen.'}
        </div>
      )}
    </Empty>
  )
}

type PagesProps = {
  label: string
  title: string
  page: string
  free: { title: string; after: string } | false
  children: ReactNode
}

export function Pages({ label, title, page, free, children }: PagesProps): ReactElement {
  const isWide = useIsWide()
  const slide = useSlide(page)
  return (
    <section className={styles.pages} aria-label={label}>
      {!isWide && (
        <div key={`title ${page}`} className={slide}>
          <ViewHeading title={title} />
        </div>
      )}
      {free && !isWide ? (
        <div key={page} className={slide}>
          <FreeDays {...free} />
        </div>
      ) : (
        <div className={styles.scroll}>
          <div key={page} className={classes(styles.page, slide)}>
            {children}
          </div>
        </div>
      )}
    </section>
  )
}

export function NoSchedule(): ReactElement {
  const planned = useSchedule(hasPlan)
  const signedIn = useSettings(isSignedIn)
  const busy = useSync((s) => s.busy)
  if (planned) return <Empty>Der geladene Stundenplan enthält keine Termine.</Empty>

  if (!signedIn) {
    return (
      <Empty>
        <div>Alle importierten Kalender sind ausgeblendet.</div>
        <Button
          onClick={() => {
            showArea('files')
            openSettings()
          }}
        >
          Zu den Kalendern
        </Button>
      </Empty>
    )
  }
  return (
    <Empty>
      <div>Es ist kein Stundenplan gespeichert.</div>
      <Button onClick={reload} aria-disabled={busy}>
        {busy ? 'Lädt…' : 'Stundenplan laden'}
      </Button>
    </Empty>
  )
}
