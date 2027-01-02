import type { ReactElement } from 'react'
import {
  changeSettings,
  isSignedIn,
  setNotifyChangesAndAsk,
  useSettings
} from '../../stores/settings'
import { SwitchRow } from './Row'

export function Notices(): ReactElement {
  const settings = useSettings()
  const signedIn = isSignedIn(settings)
  return (
    <>
      <SwitchRow
        title="Bei Änderungen"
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
