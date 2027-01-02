import type { ReactElement } from 'react'
import { changeSettings, useSettings } from '../../stores/settings'
import { Segments } from '../ui/Segments'
import { Row, SwitchRow } from './Row'

const THEMES = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Hell' },
  { value: 'dark', label: 'Dunkel' }
] as const

export function General(): ReactElement {
  const settings = useSettings()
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
        title="Nächste Klausuren"
        checked={settings.showExams}
        onChange={(showExams) => changeSettings({ showExams })}
      />
      <SwitchRow
        title="Aufgaben"
        hint="Stehen beim nächsten Termin des Fachs, bis du sie abhakst"
        checked={settings.showTasks}
        onChange={(showTasks) => changeSettings({ showTasks })}
      />
    </>
  )
}
