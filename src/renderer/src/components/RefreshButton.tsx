import { Popover } from 'radix-ui'
import { useRef, useState, type ReactElement } from 'react'
import { formatAge, formatSavedAt } from '../../../shared/date'
import { keepFocus } from '../lib/dom'
import { useNow, useSchedule } from '../stores/schedule'
import { isSignedIn, useSettings } from '../stores/settings'
import { REFRESH_BUTTON } from '../stores/shortcuts'
import { reload, useSync } from '../stores/sync'
import { openAccount, useView } from '../stores/view'
import styles from './TopBar.module.css'
import { Button } from './ui/Button'
import { ByWidth } from './ui/Display'
import { Icon } from './ui/Icon'

export function RefreshButton(): ReactElement | null {
  const [open, setOpen] = useState(false)
  const toLogin = useRef(false)
  const problem = useSync((s) => s.problem)
  const busy = useSync((s) => s.busy)
  const savedAt = useSchedule((s) => s.savedAt)
  const canReload = useSettings(isSignedIn)
  const inSettings = useView((s) => s.view === 'settings')
  const now = new Date(useNow())

  const loaded = savedAt !== null
  if (!busy && !problem && (inSettings || (!loaded && !canReload))) return null

  const failed = problem !== null && !busy
  const explains = failed || !canReload
  if (open && (busy || !explains)) setOpen(false)
  const needsLogin = problem?.reason === 'login' || !canReload
  const age = loaded ? formatAge(savedAt, now) : null
  const name = age && `${failed ? 'Aktualisierung fehlgeschlagen. ' : ''}Stand ${age.long}`

  function press(next: boolean): void {
    if (busy) return
    if (explains) setOpen(next)
    else void reload()
  }

  return (
    <Popover.Root open={open} onOpenChange={press}>
      <Popover.Trigger asChild>
        <Button
          id={REFRESH_BUTTON}
          variant={failed ? 'danger' : 'ghost'}
          aria-disabled={busy}
          aria-haspopup={explains ? 'dialog' : undefined}
          aria-expanded={explains ? open : undefined}
          aria-keyshortcuts="R"
          aria-label={busy ? undefined : (name ?? undefined)}
          title={explains ? undefined : 'Stundenplan aktualisieren (R)'}
        >
          <Icon name={failed ? 'warning' : 'refresh'} turning={busy} />
          {busy && 'Lädt…'}
          {!busy && !age && 'Nicht geladen'}
          {!busy && age && <ByWidth long={`Stand ${age.long}`} short={age.short} />}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className={styles.popover}
          align="end"
          sideOffset={8}
          collisionPadding={12}
          aria-label="Stand des Stundenplans"
          onCloseAutoFocus={(event) => {
            if (!toLogin.current) return
            toLogin.current = false
            event.preventDefault()
            keepFocus()
          }}
        >
          <div>
            {failed ? (
              <ProblemText />
            ) : (
              <>
                <b>Zum Aktualisieren musst du angemeldet sein.</b> Melde dich an und wähle dabei
                „Angemeldet bleiben“ aus.
              </>
            )}
          </div>
          <Button
            onClick={() => {
              setOpen(false)
              toLogin.current = needsLogin
              if (needsLogin) openAccount()
              else void reload()
            }}
          >
            {needsLogin ? 'Zur Anmeldung' : 'Erneut versuchen'}
          </Button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

export function ProblemText(): ReactElement | null {
  const problem = useSync((s) => s.problem)
  const savedAt = useSchedule((s) => s.savedAt)
  const now = useNow()
  if (!problem) return null

  return (
    <>
      <b>Der Stundenplan ist möglicherweise nicht aktuell.</b> {problem.error}
      {savedAt !== null && ` Zuletzt aktualisiert: ${formatSavedAt(savedAt, new Date(now))}.`}
    </>
  )
}
