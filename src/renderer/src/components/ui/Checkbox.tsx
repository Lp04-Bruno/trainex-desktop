import type { ReactElement, ReactNode } from 'react'
import styles from './Checkbox.module.css'

type Props = {
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
  children: ReactNode
}

export function Checkbox({ checked, disabled, onChange, children }: Props): ReactElement {
  return (
    <label className={styles.checkbox}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>{children}</span>
    </label>
  )
}
