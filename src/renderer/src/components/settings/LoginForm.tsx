import type { ReactElement } from 'react'
import { useSchedule } from '../../stores/schedule'
import {
  discardChanges,
  editUsername,
  hasSavedPassword,
  isDirty,
  isLoginVerified,
  saveSettings,
  useSettings
} from '../../stores/settings'
import { syncNow, useSync } from '../../stores/sync'
import { PasswordInput } from './PasswordInput'

export function LoginForm(): ReactElement {
  const settings = useSettings()
  const { saved, username, password, savePassword, autoRefreshEnabled, canEncrypt } = settings
  const { busy, lastAutoUpdateAt } = useSync()
  const status = useSchedule((s) => s.status)

  const passwordSaved = hasSavedPassword(settings)
  const dirty = isDirty(settings)
  const mustVerifyFirst = !passwordSaved && !isLoginVerified(settings)

  return (
    <div className="settings__grid">
      <input
        className="input"
        type="text"
        value={username}
        onChange={(e) => editUsername(e.target.value)}
        placeholder="TraiNex Login"
        autoComplete="username"
      />
      <PasswordInput />

      {passwordSaved && username !== saved?.username && password.length === 0 && (
        <div className="settings__hint settings__hint--warn">
          Du hast den Login geändert – bitte speichern oder Passwort neu eingeben.
        </div>
      )}

      <label className="settings__checkbox">
        <input
          type="checkbox"
          checked={savePassword}
          onChange={(e) => useSettings.setState({ savePassword: e.target.checked })}
          disabled={!canEncrypt || mustVerifyFirst}
        />
        Login-Daten verschlüsselt speichern (inkl. Passwort)
        {mustVerifyFirst && ' (erst nach erfolgreichem Laden aktivierbar)'}
      </label>

      <label className="settings__checkbox">
        <input
          type="checkbox"
          checked={autoRefreshEnabled}
          onChange={(e) => useSettings.setState({ autoRefreshEnabled: e.target.checked })}
          disabled={!savePassword && !passwordSaved}
        />
        Automatisch aktualisieren (alle 2 Stunden, 06–20 Uhr)
      </label>

      {autoRefreshEnabled && lastAutoUpdateAt && (
        <div className="settings__hint">
          Letztes Auto-Update:{' '}
          {lastAutoUpdateAt.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}
        </div>
      )}

      <button className="btn" onClick={syncNow} disabled={busy}>
        {busy ? `Stundenplan wird geladen: ${status}` : 'Stundenplan laden'}
      </button>
      <div className="sync__hint">
        Passwort wird nicht gespeichert – außer du aktivierst verschlüsseltes Speichern.
      </div>
      <div className="settings__row">
        <button
          className={dirty ? 'btn btn--ghost btn--attention' : 'btn btn--ghost'}
          onClick={saveSettings}
          disabled={busy}
        >
          Einstellungen speichern
        </button>
        <button className="btn btn--ghost" onClick={discardChanges} disabled={busy || !dirty}>
          Änderungen verwerfen
        </button>
      </div>

      {dirty && (
        <div className="settings__hint settings__hint--dirty">
          Ungespeicherte Änderungen – bitte speichern.
        </div>
      )}

      {!canEncrypt && (
        <div className="settings__hint">
          Verschlüsseltes Speichern ist auf diesem System nicht verfügbar.
        </div>
      )}
      {passwordSaved && (
        <div className="settings__hint">
          Ein Passwort ist bereits gespeichert. Du musst es nicht erneut eingeben.
        </div>
      )}
    </div>
  )
}
