import { useState, type ReactElement, type ReactNode } from 'react'
import { useSubmit } from '../lib/dom'
import { useSettings } from '../stores/settings'
import { useSync } from '../stores/sync'
import { Button } from './ui/Button'
import { ErrorText, Hint } from './ui/Display'
import { Buttons, Checkbox, Field, Fields, Form } from './ui/Form'

type Login = { username: string; password: string; stay: boolean }
type Props = {
  inSetup?: boolean
  onSubmit: (login: Login) => Promise<string | null>
  children?: ReactNode
}

export function SignInForm({ inSetup, onSubmit, children }: Props): ReactElement {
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
    <Form onSubmit={submit}>
      <Fields sideBySide={inSetup}>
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
      </Fields>
      {!inSetup && (
        <Checkbox checked={stay} disabled={!canEncrypt} onChange={setStay}>
          Angemeldet bleiben
          <Hint>
            {canEncrypt
              ? 'Dein Passwort wird verschlüsselt auf diesem PC gespeichert'
              : 'Nicht verfügbar, da das Passwort auf diesem PC nicht verschlüsselt werden kann'}
          </Hint>
        </Checkbox>
      )}
      <SignInError text={error} />
      <Buttons>
        <SubmitButton label="Anmelden" />
        {children}
      </Buttons>
      <Hint>Deine Zugangsdaten werden nur an TraiNex übermittelt.</Hint>
    </Form>
  )
}

export function SignInError({ text }: { text: string | null }): ReactElement | null {
  return text ? <ErrorText role="alert">{text}</ErrorText> : null
}

export function SubmitButton({ label }: { label: string }): ReactElement {
  const busy = useSync((s) => s.busy)
  const progress = useSync((s) => s.progress)
  return <Button aria-disabled={busy}>{busy ? progress || 'Lädt…' : label}</Button>
}
