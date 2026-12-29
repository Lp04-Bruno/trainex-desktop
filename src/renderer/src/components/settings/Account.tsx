import { useEffect, useState, type FormEvent, type ReactElement } from 'react'
import { formatSavedAt } from '../../../../shared/date'
import { keepFocus } from '../../lib/focus'
import { useNow } from '../../stores/clock'
import { useSchedule } from '../../stores/schedule'
import { isSignedIn, signOut, useSettings } from '../../stores/settings'
import { signIn, useSync } from '../../stores/sync'
import { Row } from './Row'

export function Account(): ReactElement {
  const signedIn = useSettings(isSignedIn)
  useEffect(keepFocus, [signedIn])
  return signedIn ? <SignedIn /> : <SignInForm />
}

function SignInForm(): ReactElement {
  const known = useSettings((s) => s.username)
  const canEncrypt = useSettings((s) => s.canEncrypt)
  const [username, setUsername] = useState(known)
  const [password, setPassword] = useState('')
  const [stay, setStay] = useState(false)

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault()
    if (await signIn({ username: username.trim(), password, stay })) setPassword('')
  }

  return (
    <form className="form" onSubmit={submit}>
      <div>Melde dich an, um deinen Stundenplan aus TraiNex zu laden.</div>
      <label className="field">
        Benutzername
        <input
          className="input"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          spellCheck={false}
        />
      </label>
      <label className="field">
        Passwort
        <input
          className="input"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />
      </label>
      <label className="checkbox">
        <input
          type="checkbox"
          checked={stay}
          disabled={!canEncrypt}
          onChange={(e) => setStay(e.target.checked)}
        />
        <span>
          Angemeldet bleiben
          <span className="hint">
            {canEncrypt
              ? 'Speichert das Passwort verschlüsselt auf diesem PC und hält den Plan von selbst aktuell.'
              : 'Auf diesem PC nicht möglich, weil sich das Passwort nicht verschlüsseln lässt.'}
          </span>
        </span>
      </label>
      <SubmitButton label="Anmelden" />
      <div className="hint">
        Deine Zugangsdaten gehen nur an TraiNex. Ohne „Angemeldet bleiben“ wird das Passwort nicht
        gespeichert.
      </div>
    </form>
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

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault()
    if (await signIn({ username, password, stay: true })) onDone()
  }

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

/** Says what the login is doing, which can take a while. */
function SubmitButton({ label }: { label: string }): ReactElement {
  const busy = useSync((s) => s.busy)
  const progress = useSync((s) => s.progress)
  return (
    <button className="btn" aria-disabled={busy}>
      {busy ? progress || 'Lädt…' : label}
    </button>
  )
}
