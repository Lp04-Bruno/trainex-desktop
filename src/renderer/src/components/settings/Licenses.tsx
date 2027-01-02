import { useState, type ReactElement } from 'react'
import type { License } from '../../../../shared/api'
import { showToast } from '../../stores/toast'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Hint } from '../ui/Display'
import { Icon } from '../ui/Icon'
import styles from './Licenses.module.css'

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
      trigger={
        <Button variant="ghost" aria-label="Lizenzen anzeigen">
          Anzeigen
        </Button>
      }
    >
      {licenses?.map((license) => (
        <LicenseText key={`${license.name}@${license.version}`} {...license} />
      ))}
    </Dialog>
  )
}

function LicenseText({ name, version, license, url, text }: License): ReactElement {
  return (
    <details className={styles.license}>
      <summary>
        <Icon name="down" />
        <span className={styles.name}>
          {name} <Hint>{version}</Hint>
        </span>
        <Hint>{license}</Hint>
      </summary>
      {url && (
        <p>
          <Hint>{url}</Hint>
        </p>
      )}
      <p className={styles.text}>{text}</p>
    </details>
  )
}
