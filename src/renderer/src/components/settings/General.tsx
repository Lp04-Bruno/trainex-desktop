import type { ReactElement } from 'react'
import {
  changeSettings,
  isSignedIn,
  setNotifyChangesAndAsk,
  useSettings
} from '../../stores/settings'
import { Segments } from '../ui/Segments'
import { Licenses } from './Licenses'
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
      <Row title="Design">
        <Segments
          label="Design"
          value={settings.theme}
          options={THEMES}
          onChange={(theme) => changeSettings({ theme })}
        />
      </Row>
      <SwitchRow
        title="Animationen"
        checked={settings.animations}
        onChange={(animations) => changeSettings({ animations })}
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
        onChange={(keepRunning) => changeSettings({ keepRunning })}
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
        <Licenses />
      </Row>
    </>
  )
}
