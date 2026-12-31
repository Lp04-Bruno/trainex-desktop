import { useEffect, type ReactElement } from 'react'
import { keepFocus } from '../lib/dom'
import { hasPlan, importFile, planCount, useSchedule } from '../stores/schedule'
import { changeSettings, isSignedIn, setStaySignedIn, useSettings } from '../stores/settings'
import { signIn, useSync } from '../stores/sync'
import { leaveSetup, startSetup } from '../stores/view'
import { SwitchRow } from './settings/Row'
import styles from './Setup.module.css'
import { SignInForm } from './SignInForm'
import { Button } from './ui/Button'

export function Setup(): ReactElement {
  const done = useSchedule(hasPlan)
  const busy = useSync((s) => s.busy)
  const settings = useSettings()
  const { username, canEncrypt, notifyChanges, keepRunning } = settings
  const signedIn = isSignedIn(settings)
  useEffect(keepFocus, [done])

  async function submit(login: Parameters<typeof signIn>[0]): Promise<string | null> {
    startSetup()
    const error = await signIn(login)
    if (error) leaveSetup()
    return error
  }

  return (
    <main className={styles.setup} aria-label="Stundenplan einrichten" tabIndex={-1}>
      <div className={styles.page}>
        <h2>Stundenplan einrichten</h2>
        <section className={styles.login}>
          <h3>1. Bei TraiNex anmelden</h3>
          {done ? (
            <div>
              Angemeldet als <b>{username}</b>, {planCount()} geladen
            </div>
          ) : (
            <SignInForm inSetup onSubmit={submit}>
              <Button
                type="button"
                variant="link"
                onClick={() => !busy && void importFile()}
                aria-disabled={busy}
              >
                Nur eine Kalenderdatei öffnen
              </Button>
            </SignInForm>
          )}
        </section>
        <SwitchRow
          look="step"
          title="2. Angemeldet bleiben"
          hint={
            canEncrypt
              ? 'Dein Passwort wird verschlüsselt auf diesem PC gespeichert'
              : 'Nicht verfügbar, da das Passwort auf diesem PC nicht verschlüsselt werden kann'
          }
          checked={signedIn}
          disabled={!done || !canEncrypt}
          onChange={setStaySignedIn}
        />
        <SwitchRow
          look="step"
          title="3. Über Änderungen benachrichtigen"
          hint="Nur für Termine in den nächsten 7 Tagen"
          checked={done && notifyChanges}
          disabled={!done}
          onChange={(on) => changeSettings({ notifyChanges: on })}
        />
        <SwitchRow
          look="substep"
          title="Auch bei geschlossenem Fenster"
          hint={
            done && !signedIn
              ? 'Dafür musst du angemeldet bleiben'
              : 'Die App läuft dann im Infobereich neben der Uhr weiter'
          }
          checked={keepRunning}
          disabled={!signedIn || !notifyChanges}
          onChange={(on) => changeSettings({ keepRunning: on })}
        />
        {done && <Button onClick={leaveSetup}>Zum Stundenplan</Button>}
      </div>
    </main>
  )
}
