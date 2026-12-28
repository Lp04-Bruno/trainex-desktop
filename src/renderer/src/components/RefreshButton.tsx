import { Popover } from 'radix-ui'
import { useState, type ReactElement } from 'react'
import { formatAge } from '../lib/date'
import { useNow } from '../stores/clock'
import { useSchedule } from '../stores/schedule'
import { hasSavedPassword, useSettings } from '../stores/settings'
import { reload, useSync } from '../stores/sync'
import { openSettings } from '../stores/view'
import { Icon } from './Icon'
import { ProblemText } from './ProblemText'

/**
 * Shows how old the schedule is and loads it again. When that failed or needs a login first, a
 * click explains it instead.
 */
export function RefreshButton(): ReactElement | null {
  const problem = useSync((s) => s.problem)
  const busy = useSync((s) => s.busy)
  const loaded = useSchedule((s) => s.source !== null)
  const canReload = useSettings(hasSavedPassword)

  if (busy) {
    return (
      <button className="btn btn--ghost" disabled>
        <Icon name="refresh" />
        Lädt…
      </button>
    )
  }
  if (problem || (loaded && !canReload)) return <Explained failed={problem !== null} />
  if (!canReload) return null
  return (
    <button className="btn btn--ghost" onClick={reload} title="Stundenplan neu laden">
      <Icon name="refresh" />
      <Age />
    </button>
  )
}

function Explained({ failed }: { failed: boolean }): ReactElement {
  const [open, setOpen] = useState(false)
  const reason = useSync((s) => s.problem?.reason)
  const canReload = useSettings(hasSavedPassword)
  const needsLogin = reason === 'login' || !canReload

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className={failed ? 'btn btn--danger' : 'btn btn--ghost'}>
        <Icon name={failed ? 'warning' : 'refresh'} />
        <Age />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="popover"
          align="end"
          sideOffset={8}
          collisionPadding={12}
          aria-label="Stand des Stundenplans"
        >
          <div>
            {failed ? (
              <ProblemText />
            ) : (
              <>
                <b>Zum Neuladen fehlt die Anmeldung.</b> Speichere deine Login-Daten in den
                Einstellungen, dann lädt dieser Knopf den Stundenplan neu.
              </>
            )}
          </div>
          <button
            className="btn"
            onClick={() => {
              setOpen(false)
              if (needsLogin) openSettings()
              else void reload()
            }}
          >
            {needsLogin ? 'Zur Anmeldung' : 'Jetzt versuchen'}
          </button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function Age(): ReactElement {
  const savedAt = useSchedule((s) => s.savedAt)
  const now = useNow()
  if (savedAt === null) return <>Nicht geladen</>

  const age = formatAge(savedAt, new Date(now))
  return (
    <>
      <span className="wide-only">Stand {age.long}</span>
      <span className="narrow-only">{age.short}</span>
    </>
  )
}
