import { useState, type ReactElement } from 'react'
import type { License } from '../../../../shared/api'
import { showToast } from '../../stores/toast'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Icon } from '../ui/Icon'

export function Licenses(): ReactElement {
  const [licenses, setLicenses] = useState<License[] | null>(null)

  const toggle = async (open: boolean): Promise<void> => {
    if (!open) return setLicenses(null)
    try {
      setLicenses(await window.api.getLicenses())
    } catch (e) {
      console.error(e)
      showToast('error', 'Die Lizenzen konnten nicht geladen werden.')
    }
  }

  return (
    <Dialog
      title="Lizenzen"
      open={licenses !== null}
      onOpenChange={(open) => void toggle(open)}
      trigger={<Button variant="ghost">Lizenzen</Button>}
    >
      {licenses?.map((license) => (
        <LicenseText key={`${license.name}@${license.version}`} {...license} />
      ))}
    </Dialog>
  )
}

function LicenseText({ name, version, license, url, text }: License): ReactElement {
  return (
    <details className="license">
      <summary>
        <Icon name="down" />
        <span className="license__name">
          {name} <span className="hint">{version}</span>
        </span>
        <span className="hint">{license}</span>
      </summary>
      {url && <p className="hint">{url}</p>}
      <p className="license__text">{text}</p>
    </details>
  )
}
