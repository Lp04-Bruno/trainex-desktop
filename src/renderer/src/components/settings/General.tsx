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
      <SwitchRow
        title="Animationen"
        hint="Unabhängig von der Einstellung in Windows"
        checked={settings.animations}
        onChange={setAnimations}
      />
      <SwitchRow
        title="Automatisch aktualisieren"
        hint={
          signedIn
            ? 'Beim Start und zwischen 6 und 20 Uhr alle 2 Stunden'
            : 'Dafür musst du unter „Konto“ angemeldet bleiben'
        }
        checked={settings.autoRefreshEnabled}
        disabled={!signedIn}
        onChange={setAutoRefresh}
      />
      <SwitchRow
        title="Änderungen melden"
        hint="Windows-Meldung für die nächsten 7 Tage. Am Termin stehen Änderungen in jedem Fall."
        checked={settings.notifyChanges}
        onChange={setNotifyChangesAndAsk}
      />
      <SwitchRow
        title="Im Infobereich weiterlaufen"
        hint={
          signedIn
            ? 'Nach dem Schließen läuft die App neben der Uhr weiter und meldet Änderungen'
            : 'Dafür musst du unter „Konto“ angemeldet bleiben'
        }
        checked={settings.keepRunning}
        disabled={!signedIn}
        onChange={setKeepRunning}
      />
      <Row
        title="Tastenkürzel im Plan"
        hint={
          <>
            <b>←</b> und <b>→</b> blättern, <b>T</b> springt zu heute, <b>R</b> lädt den Plan neu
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
