import { useId, type ReactElement } from 'react'
import icon from '../../../../../resources/icon.svg'
import { classes } from '../../lib/dom'
import {
  changeSettings,
  isSignedIn,
  switchNotice,
  useSettings,
  type NoticeName
} from '../../stores/settings'
import { Switch } from '../ui/Form'
import styles from './Notices.module.css'
import { SwitchRow } from './Row'

type Step = { name: NoticeName; when: string; title: string; example: [string, string] }

const STEPS: Step[] = [
  {
    name: 'notifyTomorrow',
    when: 'Um 19 Uhr',
    title: 'Blick auf morgen',
    example: [
      'Morgen ab 08:15 Uhr',
      '08:15 Uhr: Mathematik II, SEM 1.12\n10:15 Uhr: Statistik, SEM 2.04'
    ]
  },
  {
    name: 'notifyLessons',
    when: '15 min vorher',
    title: 'Vor jedem Termin',
    example: ['Mathematik II um 08:15 Uhr', 'SEM 1.12, Hauptgebäude']
  },
  {
    name: 'notifyChanges',
    when: 'Jederzeit',
    title: 'Bei Änderungen in den nächsten 7 Tagen',
    example: ['Raum geändert', 'Statistik\nDi., 12.01., 10:15 Uhr, ZME 1.05 statt SEM 2.04']
  }
]

export function Notices(): ReactElement {
  const settings = useSettings()
  const signedIn = isSignedIn(settings)
  const inTray = settings.keepRunning
    ? 'Auch bei geschlossenem Fenster'
    : 'Sonst kommen Benachrichtigungen nur bei offenem Fenster'
  return (
    <>
      <div className={styles.day}>
        {STEPS.map((step) => (
          <NoticeStep key={step.name} {...step} on={settings[step.name]} />
        ))}
      </div>
      <SwitchRow
        title="Im Infobereich weiterlaufen"
        hint={signedIn ? inTray : 'Dafür musst du angemeldet bleiben'}
        checked={settings.keepRunning}
        disabled={!signedIn}
        onChange={(keepRunning) => changeSettings({ keepRunning })}
      />
    </>
  )
}

function NoticeStep({ name, when, title, example, on }: Step & { on: boolean }): ReactElement {
  const id = useId()
  const [head, body] = example
  return (
    <label className={classes(styles.step, on && styles.on)} htmlFor={id}>
      <span id={`${id}-when`} className={styles.when}>
        {when}
      </span>
      <span className={styles.notice}>
        <span className={styles.title}>
          <span id={`${id}-title`}>{title}</span>
          <Switch
            id={id}
            aria-labelledby={`${id}-title`}
            aria-describedby={`${id}-when`}
            checked={on}
            onCheckedChange={(checked) => void switchNotice(name, checked)}
          />
        </span>
        <span className={styles.example}>
          <img src={icon} alt="" />
          <span>
            <b>{head}</b>
            {body}
          </span>
        </span>
      </span>
    </label>
  )
}
