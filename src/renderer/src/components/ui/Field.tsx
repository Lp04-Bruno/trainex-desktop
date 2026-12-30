import type { ComponentProps, ReactElement } from 'react'
import styles from './Field.module.css'

type Props = Omit<ComponentProps<'input'>, 'onChange'> & {
  label: string
  onChange: (value: string) => void
}

export function Field({ label, onChange, ...props }: Props): ReactElement {
  return (
    <label className={styles.field}>
      {label}
      <input className={styles.input} onChange={(e) => onChange(e.target.value)} {...props} />
    </label>
  )
}
