import type { ReactElement } from 'react'
import icon from '../../../../../resources/icon.svg'
import { CONTACT, type UpdateState } from '../../../../shared/api'
import { openLink } from '../../stores/settings'
import { useUpdate } from '../../stores/update'
import { Button } from '../ui/Button'
import { Hint, Progress } from '../ui/Display'
import { Buttons } from '../ui/Form'
import { GitHubMark } from '../ui/Icon'
import styles from './About.module.css'
import { Licenses } from './Licenses'
import { Row } from './Row'

const SHORTCUTS = [
  { keys: ['←', '→'], what: 'Blättern' },
  { keys: ['T'], what: 'Heute anzeigen' },
  { keys: ['R'], what: 'Stundenplan aktualisieren' }
]

export function About(): ReactElement {
  return (
    <>
      <AppAndUpdate />
      <section className={styles.shortcuts}>
        <h3>Tastenkürzel</h3>
        <dl>
          {SHORTCUTS.map(({ keys, what }) => (
            <div key={what}>
              <dt>
                {keys.map((key) => (
                  <kbd key={key}>{key}</kbd>
                ))}
              </dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
      </section>
      <Row
        title="Hilfe"
        hint={
          <a
            href={`mailto:${CONTACT}`}
            onClick={(event) => {
              event.preventDefault()
              openLink('mail')
            }}
          >
            {CONTACT}
          </a>
        }
      >
        <Buttons>
          <Button variant="ghost" onClick={() => openLink('report')}>
            Fehler melden
          </Button>
          <Button variant="ghost" onClick={() => openLink('project')}>
            <GitHubMark />
            GitHub
          </Button>
        </Buttons>
      </Row>
      <Row title="Lizenzen">
        <Licenses />
      </Row>
      <footer className={styles.copyright}>
        <Hint>© {new Date().getFullYear()} L. Preusker, All Rights Reserved</Hint>
      </footer>
    </>
  )
}

type Step = { status: string; action: string; run: () => Promise<void> }

const { checkForUpdate, installUpdate, loadUpdate } = window.api

function stepOf({ phase, newer }: UpdateState): Step {
  const toLoad = { action: 'Installieren', run: loadUpdate }
  const toCheck = { action: 'Nach Updates suchen', run: checkForUpdate }
  switch (phase) {
    case 'available':
      return { ...toLoad, status: `Version ${newer} ist verfügbar` }
    case 'loading':
      return { ...toLoad, status: `Version ${newer} wird heruntergeladen…` }
    case 'ready':
      return {
        status: `Version ${newer} ist bereit. Sie wird beim Neustart installiert oder sobald du die App beendest.`,
        action: 'Neu starten',
        run: installUpdate
      }
    case 'installing':
      return {
        status: `Version ${newer} wird installiert…`,
        action: 'Neu starten',
        run: installUpdate
      }
    case 'failed':
      return newer
        ? { ...toLoad, status: 'Der Download ist fehlgeschlagen. Bitte versuche es erneut.' }
        : {
            ...toCheck,
            status: 'Die Suche ist fehlgeschlagen. Bitte prüfe deine Internetverbindung.'
          }
    case 'checking':
      return { ...toCheck, status: 'Suche nach Updates…' }
    case 'latest':
      return { ...toCheck, status: 'Du verwendest die neueste Version' }
    case 'unknown':
      return { ...toCheck, status: 'Beim Start sucht die App automatisch nach Updates' }
  }
}

function AppAndUpdate(): ReactElement {
  const update = useUpdate()
  const { status, action, run } = stepOf(update)
  const busy = ['checking', 'loading', 'installing'].includes(update.phase)
  const percent = update.phase === 'loading' ? (update.percent ?? 0) : null
  return (
    <div className={styles.app}>
      <img src={icon} alt="" />
      <div className={styles.name}>
        <b>TraiNex Desktop</b>
        <div>Version {update.installed}</div>
        <Hint role="status">{status}</Hint>
      </div>
      <Button
        variant={update.newer ? undefined : 'ghost'}
        aria-disabled={busy}
        onClick={() => {
          if (!busy) void run()
        }}
      >
        {percent === null ? action : `${percent} %`}
      </Button>
      {percent !== null && (
        <div role="progressbar" aria-label="Download" aria-valuenow={percent}>
          <Progress percent={percent} />
        </div>
      )}
    </div>
  )
}
