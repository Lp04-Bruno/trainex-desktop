import type { ReactElement } from 'react'
import {
  changeSettings,
  isSignedIn,
  setNotifyChangesAndAsk,
  useSettings
} from '../../stores/settings'
import { Segments } from '../ui/Segments'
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
    </>
  )
}
