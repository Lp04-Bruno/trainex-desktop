import type { ReactElement } from 'react'
import { useSync } from '../../stores/sync'
import { openSettings } from '../../stores/view'
import { ProblemText } from '../ProblemText'

/** Only a refused login gets a band of its own, since it never goes away by waiting. */
export function LoginNotice(): ReactElement | null {
  const refused = useSync((s) => s.problem?.reason === 'login')
  if (!refused) return null

  return (
    <div className="notice" role="status">
      <div>
        <ProblemText />
      </div>
      <button className="btn" onClick={openSettings}>
        Zur Anmeldung
      </button>
    </div>
  )
}
