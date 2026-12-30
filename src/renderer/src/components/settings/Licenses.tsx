import { Dialog } from 'radix-ui'
import { useState, type ReactElement } from 'react'
import type { License } from '../../../../shared/api'
import { showToast } from '../../stores/toast'
import { Icon } from '../Icon'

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
    <Dialog.Root open={licenses !== null} onOpenChange={(open) => void toggle(open)}>
      <Dialog.Trigger className="btn btn--ghost">Lizenzen</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog__back" />
        <Dialog.Content className="dialog" aria-describedby={undefined}>
          <div className="dialog__head">
            <Dialog.Title>Lizenzen</Dialog.Title>
            <Dialog.Close className="close" aria-label="Schließen">
              <Icon name="close" />
            </Dialog.Close>
          </div>
          <div className="dialog__content">
            {licenses?.map((license) => (
              <LicenseText key={`${license.name}@${license.version}`} {...license} />
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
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
