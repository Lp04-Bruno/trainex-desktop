import { useId, type ReactElement, type ReactNode } from 'react'
import { classes } from '../../lib/dom'
import { Hint } from '../ui/Display'
import { Switch } from '../ui/Form'
import styles from './Row.module.css'

type RowProps = { title: string; hint?: ReactNode; children?: ReactNode }

export function Row({ title, hint, children }: RowProps): ReactElement {
  return (
    <div className={styles.row}>
      <div className={styles.text}>
        <div>{title}</div>
        {hint && <Hint>{hint}</Hint>}
      </div>
      {children}
    </div>
  )
}

type SwitchRowProps = {
  look?: 'step' | 'substep'
  title: string
  hint?: string
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}

export function SwitchRow(props: SwitchRowProps): ReactElement {
  const { look, title, hint, checked, disabled, onChange } = props
  const id = useId()
  return (
    <label
      className={classes(styles.row, look && styles[look], disabled && styles.off)}
      htmlFor={id}
    >
      <span className={styles.text}>
        <span id={`${id}-title`}>{title}</span>
        {hint && <Hint id={`${id}-hint`}>{hint}</Hint>}
      </span>
      <Switch
        id={id}
        aria-labelledby={`${id}-title`}
        aria-describedby={hint && `${id}-hint`}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
      />
    </label>
  )
}
