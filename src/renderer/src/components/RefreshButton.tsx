import { Popover } from 'radix-ui'
import { useRef, useState, type ReactElement } from 'react'
import { formatAge } from '../../../shared/date'
import { focusPage } from '../lib/focus'
import { useNow } from '../stores/clock'
import { useSchedule } from '../stores/schedule'
import { hasSavedPassword, useSettings } from '../stores/settings'
import { REFRESH_BUTTON } from '../stores/shortcuts'
import { reload, useSync } from '../stores/sync'
import { openSettings } from '../stores/view'
import { Icon } from './Icon'
import { ProblemText } from './ProblemText'

/**
 * Shows how old the schedule is and loads it again. When that failed or needs a login first, a
 * click explains it instead. Always the same button, so that it keeps the focus while loading.
 */
export function RefreshButton(): ReactElement | null {
  const [open, setOpen] = useState(false)
  const toLogin = useRef(false)
  const problem = useSync((s) => s.problem)
  const busy = useSync((s) => s.busy)
  const savedAt = useSchedule((s) => s.savedAt)
  const canReload = useSettings(hasSavedPassword)
  const now = new Date(useNow())

  const loaded = savedAt !== null
  if (!busy && !problem && !loaded && !canReload) return null

  const failed = problem !== null && !busy
  const explains = failed || !canReload
  // It must not come back on its own with the next problem
  if (open && (busy || !explains)) setOpen(false)
  const needsLogin = problem?.reason === 'login' || !canReload
  const age = loaded ? formatAge(savedAt, now) : null
  // Small windows leave out a part of it, and red says nothing to a screen reader
  const name = age && `${failed ? 'Aktualisieren fehlgeschlagen. ' : ''}Stand ${age.long}`

  function press(next: boolean): void {
    if (busy) return
    if (explains) setOpen(next)
    else void reload()
  }

  return (
    <Popover.Root open={open} onOpenChange={press}>
      <Popover.Trigger
        id={REFRESH_BUTTON}
        className={failed ? 'btn btn--danger' : 'btn btn--ghost'}
        aria-disabled={busy}
        aria-haspopup={explains ? 'dialog' : undefined}
        aria-expanded={explains ? open : undefined}
        aria-keyshortcuts="R"
        aria-label={busy ? undefined : (name ?? undefined)}
        title={explains ? undefined : 'Stundenplan neu laden (R)'}
      >
        <Icon name={failed ? 'warning' : 'refresh'} />
        {busy && 'Lädt…'}
        {!busy && !age && 'Nicht geladen'}
        {!busy && age && (
          <>
            <span className="wide-only">Stand {age.long}</span>
            <span className="narrow-only">{age.short}</span>
          </>
        )}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="popover"
          align="end"
          sideOffset={8}
          collisionPadding={12}
          aria-label="Stand des Stundenplans"
          onCloseAutoFocus={(event) => {
            // Otherwise the focus goes back to the button
            if (!toLogin.current) return
            toLogin.current = false
            event.preventDefault()
            focusPage()
          }}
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
              toLogin.current = needsLogin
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
