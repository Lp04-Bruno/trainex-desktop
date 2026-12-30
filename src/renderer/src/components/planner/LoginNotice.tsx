import type { ReactElement } from 'react'
import { useSync } from '../../stores/sync'
import { openAccount } from '../../stores/view'
import { ProblemText } from '../ProblemText'
import { Button } from '../ui/Button'

export function LoginNotice(): ReactElement | null {
  const refused = useSync((s) => s.problem?.reason === 'login')
  if (!refused) return null

  return (
    <div className="notice" role="status">
      <div>
        <ProblemText />
      </div>
      <Button onClick={openAccount}>Zur Anmeldung</Button>
    </div>
  )
}
