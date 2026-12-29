import { useState, type ReactElement } from 'react'
import { useUpdate } from '../../stores/update'
import { Row } from './Row'

export function OldVersion(): ReactElement | null {
  const old = useUpdate((s) => s.old)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  if (!old) return null

  async function remove(): Promise<void> {
    if (busy) return
    setBusy(true)
    await window.api.removeOldVersion().finally(() => setBusy(false))
    setFailed(true)
  }

  return (
    <Row
      title={`Die alte Version ${old} ist noch installiert`}
      hint={
        failed && !busy
          ? 'Das Entfernen hat nicht geklappt. Du kannst sie auch in Windows unter „Installierte Apps“ entfernen.'
          : 'Sie wird nicht mehr unterstützt und bekommt keine Updates. Deine Daten bleiben beim Entfernen erhalten.'
      }
    >
      <button className="btn" aria-disabled={busy} onClick={remove}>
        {busy ? 'Wird entfernt…' : 'Entfernen'}
      </button>
    </Row>
  )
}
