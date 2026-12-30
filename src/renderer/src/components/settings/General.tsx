import type { ReactElement } from 'react'
import {
  isSignedIn,
  setAnimations,
  setAutoRefresh,
  setKeepRunning,
  setNotifyChangesAndAsk,
  setTheme,
  useSettings
} from '../../stores/settings'
import { Segments } from '../Segments'
import { OldVersion } from './OldVersion'
import { Row, SwitchRow } from './Row'
import { Update } from './Update'

const THEMES = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Hell' },
  { value: 'dark', label: 'Dunkel' }
] as const

export function General(): ReactElement {
  const settings = useSettings()
  const signedIn = isSignedIn(settings)
  return (
    <>
      <Update />
      <OldVersion />
      <Row title="Design">
        <Segments label="Design" value={settings.theme} options={THEMES} onChange={setTheme} />
      </Row>
      <SwitchRow title="Animationen" checked={settings.animations} onChange={setAnimations} />
      <SwitchRow
        title="Automatisch aktualisieren"
        hint={
          signedIn ? 'Alle 2 Stunden zwischen 6 und 20 Uhr' : 'Dafür musst du angemeldet bleiben'
        }
        checked={settings.autoRefreshEnabled}
        disabled={!signedIn}
        onChange={setAutoRefresh}
      />
      <SwitchRow
        title="Über Änderungen benachrichtigen"
        hint="Nur für Termine in den nächsten 7 Tagen"
        checked={settings.notifyChanges}
        onChange={setNotifyChangesAndAsk}
      />
      <SwitchRow
        title="Im Infobereich weiterlaufen"
        hint={signedIn ? 'Auch bei geschlossenem Fenster' : 'Dafür musst du angemeldet bleiben'}
        checked={settings.keepRunning}
        disabled={!signedIn}
        onChange={setKeepRunning}
      />
      <Row
        title="Tastenkürzel"
        hint={
          <>
            <b>←</b> und <b>→</b> zum Blättern, <b>T</b> für heute, <b>R</b> zum Aktualisieren
          </>
        }
      />
      <Row
        title="Über TraiNex Desktop"
        hint={
          <>
            Kontakt: l.preusker@stud.phwt.de
            <br />© {new Date().getFullYear()} L. Preusker, All Rights Reserved
          </>
        }
      >
        <button className="btn btn--ghost" onClick={window.api.showLicenses}>
          Lizenzen
        </button>
      </Row>
    </>
  )
}
