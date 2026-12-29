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
import { setSyncDate, useSync } from '../../stores/sync'
import { Segments } from '../Segments'
import { Row, SwitchRow } from './Row'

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
      <MonthRow />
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
            <br />© {new Date().getFullYear()}, All Rights Reserved, Details in der Datei LICENSE
          </>
        }
      />
    </>
  )
}

function MonthRow(): ReactElement {
  const { month, year } = useSync.getState().date
  return (
    <Row
      title="Laden ab"
      hint="TraiNex liefert diesen Monat und alles danach. Ein früherer Monat gilt nur beim Laden von Hand und nur bis morgen oder zum Neustart."
    >
      <input
        className="input input--month"
        type="month"
        aria-label="Laden ab Monat"
        min="2000-01"
        max="2100-12"
        // Not controlled, since a half typed year must not be thrown away
        defaultValue={`${year}-${String(month).padStart(2, '0')}`}
        onChange={(e) => {
          if (!e.target.value || !e.target.validity.valid) return
          const [newYear, newMonth] = e.target.value.split('-').map(Number)
          setSyncDate({ year: newYear, month: newMonth })
        }}
      />
    </Row>
  )
}
