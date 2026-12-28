import type { ReactElement } from 'react'
import { editPassword, hasSavedPassword, useSettings } from '../../stores/settings'

const MASK = '••••••••'

/** Shows dots for a saved password. The first key typed replaces them all. */
export function PasswordInput(): ReactElement {
  const password = useSettings((s) => s.password)
  const masked = useSettings((s) => hasSavedPassword(s) && !s.password && !s.passwordEdited)

  return (
    <input
      className="input"
      type="password"
      value={masked ? MASK : password}
      onKeyDown={(e) => {
        if (!masked) return
        if (e.key === 'Backspace' || e.key === 'Delete') {
          e.preventDefault()
          editPassword('')
        } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault()
          editPassword(e.key)
        }
      }}
      onPaste={(e) => {
        if (!masked) return
        e.preventDefault()
        editPassword(e.clipboardData.getData('text'))
      }}
      onChange={(e) => {
        const { value } = e.target
        editPassword(masked && value.startsWith(MASK) ? value.slice(MASK.length) : value)
      }}
      placeholder="TraiNex Passwort"
      autoComplete="current-password"
    />
  )
}
