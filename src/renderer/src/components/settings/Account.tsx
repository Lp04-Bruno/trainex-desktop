import { useEffect, useState, type ReactElement } from 'react'
import { formatSavedAt } from '../../../../shared/date'
import { keepFocus } from '../../lib/focus'
import { useSubmit } from '../../lib/useSubmit'
import { useNow } from '../../stores/clock'
import { useSchedule } from '../../stores/schedule'
import { isSignedIn, signOut, useSettings } from '../../stores/settings'
import { signIn, useSync } from '../../stores/sync'
import { SignInError, SignInForm, SubmitButton } from '../SignInForm'
import { Row } from './Row'

export function Account(): ReactElement {
  const signedIn = useSettings(isSignedIn)
  useEffect(keepFocus, [signedIn])
  if (signedIn) return <SignedIn />
  return (
    <>
      <div>Melde dich an, um deinen Stundenplan aus TraiNex zu laden.</div>
      <SignInForm canStay onSubmit={signIn} />
    </>
  )
}

function SignedIn(): ReactElement {
  const username = useSettings((s) => s.username)
  const savedAt = useSchedule((s) => s.savedAt)
  const busy = useSync((s) => s.busy)
  const refused = useSync((s) => s.problem?.reason === 'login')
  const [editing, setEditing] = useState(false)
  const now = useNow()
  useEffect(keepFocus, [editing, refused])

  return (
    <>
      <Row
        title={`Angemeldet als ${username}`}
        hint={savedAt !== null && `Stand des Plans: ${formatSavedAt(savedAt, new Date(now))}`}
      >
        {/* Not disabled, it would lose the focus */}
        <button
          className="btn btn--ghost"
          onClick={() => !busy && void signOut()}
          aria-disabled={busy}
        >
          Abmelden
        </button>
      </Row>
      <Row
        title="Passwort"
        hint={
          refused ? (
            <span className="refused">
              TraiNex hat das gespeicherte Passwort abgelehnt. Bitte gib das neue ein.
            </span>
          ) : (
            'Verschlüsselt auf diesem PC'
          )
        }
      >
        {!editing && !refused && (
          <button
            className="btn btn--ghost"
            aria-label="Passwort ändern"
            onClick={() => setEditing(true)}
          >
            Ändern
          </button>
        )}
      </Row>
      {(editing || refused) && (
        <PasswordForm username={username} onDone={() => setEditing(false)} canCancel={!refused} />
      )}
    </>
  )
}

type PasswordFormProps = { username: string; onDone: () => void; canCancel: boolean }

function PasswordForm({ username, onDone, canCancel }: PasswordFormProps): ReactElement {
  const [password, setPassword] = useState('')
  const { error, submit } = useSubmit(() => signIn({ username, password, stay: true }), onDone)

  return (
    <form className="form" onSubmit={submit}>
      <label className="field">
        Neues Passwort
        <input
          className="input"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          // Only after a click on "Ändern", not when the page opens
          autoFocus={canCancel}
        />
      </label>
      <div className="hint">
        Gespeichert wird es, sobald die Anmeldung bei TraiNex damit geklappt hat.
      </div>
      <SignInError text={error} />
      <div className="buttons">
        <SubmitButton label="Prüfen und speichern" />
        {canCancel && (
          <button type="button" className="btn btn--ghost" onClick={onDone}>
            Abbrechen
          </button>
        )}
      </div>
    </form>
  )
}
