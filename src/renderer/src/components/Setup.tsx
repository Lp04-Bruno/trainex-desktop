import { useEffect, type ReactElement } from 'react'
import { keepFocus } from '../lib/focus'
import { importFile, shownCount, useSchedule } from '../stores/schedule'
import {
  isSignedIn,
  setKeepRunning,
  setNotifyChanges,
  setStaySignedIn,
  useSettings
} from '../stores/settings'
import { signIn, useSync } from '../stores/sync'
import { leaveSetup, startSetup } from '../stores/view'
import { SwitchRow } from './settings/Row'
import { SignInForm } from './SignInForm'

/** The first steps. What follows the login is there from the start, but only works after it. */
export function Setup(): ReactElement {
  const done = useSchedule((s) => s.source !== null)
  const busy = useSync((s) => s.busy)
  const settings = useSettings()
  const { username, canEncrypt, notifyChanges, keepRunning } = settings
  const signedIn = isSignedIn(settings)
  useEffect(keepFocus, [done])

  async function submit(login: Parameters<typeof signIn>[0]): Promise<string | null> {
    // Before the schedule is there, or the planner would take over
    startSetup()
    const error = await signIn(login)
    if (error) leaveSetup()
    return error
  }

  return (
    <main className="setup" aria-label="Stundenplan einrichten" tabIndex={-1}>
      <div className="setup__page">
        <h2>Stundenplan einrichten</h2>
        <section className="setup__login">
          <h3>1. Bei TraiNex anmelden</h3>
          {done ? (
            <div>
              Angemeldet als <b>{username}</b>, {shownCount()} geladen
            </div>
          ) : (
            <SignInForm onSubmit={submit}>
              <button
                type="button"
                className="btn btn--link"
                onClick={() => !busy && void importFile()}
                aria-disabled={busy}
              >
                Nur eine Kalenderdatei öffnen
              </button>
            </SignInForm>
          )}
        </section>
        <SwitchRow
          title="2. Angemeldet bleiben"
          hint={
            canEncrypt
              ? 'Speichert das Passwort verschlüsselt auf diesem PC und hält den Plan aktuell'
              : 'Auf diesem PC nicht möglich, weil sich das Passwort nicht verschlüsseln lässt'
          }
          checked={signedIn}
          disabled={!done || !canEncrypt}
          onChange={setStaySignedIn}
        />
        <SwitchRow
          title="3. Über Änderungen informieren"
          hint="Windows-Meldung, wenn sich in den nächsten 7 Tagen etwas ändert"
          checked={done && notifyChanges}
          disabled={!done}
          onChange={setNotifyChanges}
        />
        <SwitchRow
          title="Auch bei geschlossenem Fenster"
          hint={
            done && !signedIn
              ? 'Dafür musst du angemeldet bleiben'
              : 'Die App läuft dann im Infobereich neben der Uhr weiter'
          }
          checked={keepRunning}
          disabled={!signedIn || !notifyChanges}
          onChange={setKeepRunning}
        />
        {done && (
          <button className="btn" onClick={leaveSetup}>
            Zum Stundenplan
          </button>
        )}
      </div>
    </main>
  )
}
