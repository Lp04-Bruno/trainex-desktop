import { useEffect, useState, type ReactElement } from 'react'
import { formatSavedAt } from '../../../../shared/date'
import { keepFocus } from '../../lib/focus'
import { useSubmit } from '../../lib/useSubmit'
import { useNow } from '../../stores/clock'
import { useSchedule } from '../../stores/schedule'
import { isSignedIn, signOut, useSettings } from '../../stores/settings'
import { signIn, useSync } from '../../stores/sync'
import { SignInError, SignInForm, SubmitButton } from '../SignInForm'
import { Button } from '../ui/Button'
import { Field } from '../ui/Field'
import { Row } from './Row'

export function Account(): ReactElement {
  const signedIn = useSettings(isSignedIn)
  useEffect(keepFocus, [signedIn])
  if (signedIn) return <SignedIn />
  return (
    <>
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
        hint={savedAt !== null && `Zuletzt aktualisiert: ${formatSavedAt(savedAt, new Date(now))}`}
      >
        <Button variant="ghost" onClick={() => !busy && void signOut()} aria-disabled={busy}>
          Abmelden
        </Button>
      </Row>
      <Row
        title="Passwort"
        hint={
          refused ? (
            <span className="refused">
              TraiNex hat das gespeicherte Passwort abgelehnt. Bitte gib dein aktuelles Passwort
              ein.
            </span>
          ) : (
            'Verschlüsselt auf diesem PC gespeichert'
          )
        }
      >
        {!editing && !refused && (
          <Button variant="ghost" aria-label="Passwort ändern" onClick={() => setEditing(true)}>
            Ändern
          </Button>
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
      <Field
        label="Neues Passwort"
        type="password"
        value={password}
        onChange={setPassword}
        autoComplete="current-password"
        autoFocus={canCancel}
      />
      <SignInError text={error} />
      <div className="buttons">
        <SubmitButton label="Prüfen und speichern" />
        {canCancel && (
          <Button type="button" variant="ghost" onClick={onDone}>
            Abbrechen
          </Button>
        )}
      </div>
    </form>
  )
}
