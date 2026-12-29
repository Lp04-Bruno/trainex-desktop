import type { ReactElement } from 'react'
import type { UpdateState } from '../../../../shared/api'
import { useUpdate } from '../../stores/update'
import { Row } from './Row'

type Step = { title: string; hint: string; action: string; run: () => Promise<void> }

const { checkForUpdate, installUpdate, loadUpdate } = window.api

function stepOf({ installed, phase, newer }: UpdateState): Step {
  const title = newer ? `Version ${newer} ist verfügbar` : `Version ${installed}`
  const toLoad = { title, action: 'Installieren', run: loadUpdate }
  const toCheck = { title, action: 'Nach Updates suchen', run: checkForUpdate }
  switch (phase) {
    case 'available':
      return { ...toLoad, hint: `Installiert ist ${installed}. Deine Daten bleiben erhalten.` }
    case 'loading':
      return { ...toLoad, hint: 'Wird geladen, du kannst die App weiter benutzen' }
    case 'ready':
      return {
        title: `Version ${newer} ist bereit`,
        hint: 'Installiert wird sie beim Neustart oder von selbst, wenn du die App beendest',
        action: 'Neu starten',
        run: installUpdate
      }
    case 'failed':
      return newer
        ? { ...toLoad, hint: 'Das Laden hat nicht geklappt. Bitte versuche es noch einmal.' }
        : { ...toCheck, hint: 'Die Suche hat nicht geklappt. Bist du mit dem Internet verbunden?' }
    case 'checking':
      return { ...toCheck, hint: 'Suche läuft…' }
    case 'latest':
      return { ...toCheck, hint: 'Das ist die neueste Version' }
    case 'unknown':
      return { ...toCheck, hint: 'Neue Versionen findet die App beim Start von selbst' }
  }
}

/** The version of the app and the way to a newer one. */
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
              aria-label="Geladen"
              aria-valuenow={percent}
            >
              <div style={{ width: `${percent}%` }} />
            </div>
          )}
        </>
      }
    >
      {/* Stays in place while busy, so that it keeps the focus */}
      <button
        className={update.newer ? 'btn' : 'btn btn--ghost'}
        aria-disabled={busy}
        onClick={() => {
          if (!busy) void run()
        }}
      >
        {percent === null ? action : `${percent} %`}
      </button>
    </Row>
  )
}
