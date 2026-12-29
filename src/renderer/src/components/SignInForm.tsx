import { useState, type ReactElement, type ReactNode } from 'react'
import { useSubmit } from '../lib/useSubmit'
import { useSettings } from '../stores/settings'
import { useSync } from '../stores/sync'

type Login = { username: string; password: string; stay: boolean }
type Props = {
  /** Asks whether to keep the password, for places that do not do so afterwards */
  canStay?: boolean
  /** Returns what went wrong, or null if the login worked */
  onSubmit: (login: Login) => Promise<string | null>
  /** Next to the button */
  children?: ReactNode
}

export function SignInForm({ canStay, onSubmit, children }: Props): ReactElement {
  const known = useSettings((s) => s.username)
  const canEncrypt = useSettings((s) => s.canEncrypt)
  const [username, setUsername] = useState(known)
  const [password, setPassword] = useState('')
  const [stay, setStay] = useState(false)

  const { error, submit } = useSubmit(
    () => onSubmit({ username: username.trim(), password, stay }),
    () => setPassword('')
  )

  return (
    <form className="form" onSubmit={submit}>
      <div className="form__login">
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
      </div>
      {canStay && (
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
      )}
      <SignInError text={error} />
      <div className="buttons">
        <SubmitButton label="Anmelden" />
        {children}
      </div>
      <div className="hint">
        Deine Zugangsdaten gehen nur an TraiNex.
        {canStay && ' Ohne „Angemeldet bleiben“ wird das Passwort nicht gespeichert.'}
      </div>
    </form>
  )
}

export function SignInError({ text }: { text: string | null }): ReactElement | null {
  return text ? (
    <div className="refused" role="alert">
      {text}
    </div>
  ) : null
}

/** Says what the login is doing, which can take a while. */
export function SubmitButton({ label }: { label: string }): ReactElement {
  const busy = useSync((s) => s.busy)
  const progress = useSync((s) => s.progress)
  return (
    <button className="btn" aria-disabled={busy}>
      {busy ? progress || 'Lädt…' : label}
    </button>
  )
}
