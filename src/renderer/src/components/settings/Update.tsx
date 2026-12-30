import type { ReactElement } from 'react'
import type { UpdateState } from '../../../../shared/api'
import { useUpdate } from '../../stores/update'
import { Button } from '../ui/Button'
import { Row } from './Row'

type Step = { title: string; hint: string; action: string; run: () => Promise<void> }

const { checkForUpdate, installUpdate, loadUpdate } = window.api

function stepOf({ installed, phase, newer }: UpdateState): Step {
  const title = newer ? `Version ${newer} ist verfügbar` : `Version ${installed}`
  const toLoad = { title, action: 'Installieren', run: loadUpdate }
  const toCheck = { title, action: 'Nach Updates suchen', run: checkForUpdate }
  switch (phase) {
    case 'available':
      return { ...toLoad, hint: `Aktuell installiert: Version ${installed}` }
    case 'loading':
      return { ...toLoad, hint: 'Wird heruntergeladen…' }
    case 'ready':
      return {
        title: `Version ${newer} ist bereit zur Installation`,
        hint: 'Die Installation erfolgt beim Neustart oder sobald du die App beendest',
        action: 'Neu starten',
        run: installUpdate
      }
    case 'failed':
      return newer
        ? { ...toLoad, hint: 'Der Download ist fehlgeschlagen. Bitte versuche es erneut.' }
        : {
            ...toCheck,
            hint: 'Die Suche ist fehlgeschlagen. Bitte prüfe deine Internetverbindung.'
          }
    case 'checking':
      return { ...toCheck, hint: 'Suche nach Updates…' }
    case 'latest':
      return { ...toCheck, hint: 'Du verwendest die neueste Version' }
    case 'unknown':
      return { ...toCheck, hint: 'Beim Start sucht die App automatisch nach Updates' }
  }
}

export function Update(): ReactElement {
  const update = useUpdate()
  const { title, hint, action, run } = stepOf(update)
  const busy = update.phase === 'checking' || update.phase === 'loading'
  const percent = update.phase === 'loading' ? (update.percent ?? 0) : null
  return (
    <Row
      title={title}
      hint={
        <>
          <span role="status">{hint}</span>
          {percent !== null && (
            <div
              className="progress setting__progress"
              role="progressbar"
              aria-label="Download"
              aria-valuenow={percent}
            >
              <div style={{ width: `${percent}%` }} />
            </div>
          )}
        </>
      }
    >
      <Button
        variant={update.newer ? undefined : 'ghost'}
        aria-disabled={busy}
        onClick={() => {
          if (!busy) void run()
        }}
      >
        {percent === null ? action : `${percent} %`}
      </Button>
    </Row>
  )
}
