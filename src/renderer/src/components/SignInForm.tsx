import { useState, type ReactElement, type ReactNode } from 'react'
import { useSubmit } from '../lib/useSubmit'
import { useSettings } from '../stores/settings'
import { useSync } from '../stores/sync'
import { Button } from './ui/Button'
import { Checkbox } from './ui/Checkbox'
import { Field } from './ui/Field'

type Login = { username: string; password: string; stay: boolean }
type Props = {
  canStay?: boolean
  onSubmit: (login: Login) => Promise<string | null>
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
        <Field
          label="Benutzername"
          value={username}
          onChange={setUsername}
          autoComplete="username"
          spellCheck={false}
        />
        <Field
          label="Passwort"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
        />
      </div>
      {canStay && (
        <Checkbox checked={stay} disabled={!canEncrypt} onChange={setStay}>
          Angemeldet bleiben
          <span className="hint">
            {canEncrypt
              ? 'Dein Passwort wird verschlüsselt auf diesem PC gespeichert'
              : 'Nicht verfügbar, da das Passwort auf diesem PC nicht verschlüsselt werden kann'}
          </span>
        </Checkbox>
      )}
      <SignInError text={error} />
      <div className="buttons">
        <SubmitButton label="Anmelden" />
        {children}
      </div>
      <div className="hint">Deine Zugangsdaten werden nur an TraiNex übermittelt.</div>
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

export function SubmitButton({ label }: { label: string }): ReactElement {
  const busy = useSync((s) => s.busy)
  const progress = useSync((s) => s.progress)
  return <Button aria-disabled={busy}>{busy ? progress || 'Lädt…' : label}</Button>
}
