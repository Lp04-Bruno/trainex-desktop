import { Switch as RadixSwitch } from 'radix-ui'
import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { classes } from '../../lib/dom'
import styles from './Form.module.css'

export function Form(props: Omit<ComponentProps<'form'>, 'className'>): ReactElement {
  return <form className={styles.form} {...props} />
}

type FieldsProps = { sideBySide?: boolean; children: ReactNode }

export function Fields({ sideBySide, children }: FieldsProps): ReactElement {
  return <div className={classes(styles.fields, sideBySide && styles.sideBySide)}>{children}</div>
}

export function Buttons({ children }: { children: ReactNode }): ReactElement {
  return <div className={styles.buttons}>{children}</div>
}

type FieldProps = Omit<ComponentProps<'input'>, 'onChange'> & {
  label: string
  onChange: (value: string) => void
}

export function Field({ label, onChange, ...props }: FieldProps): ReactElement {
  return (
    <label className={styles.field}>
      {label}
      <input className={styles.input} onChange={(e) => onChange(e.target.value)} {...props} />
    </label>
  )
}

type CheckboxProps = {
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
  children: ReactNode
}

export function Checkbox({ checked, disabled, onChange, children }: CheckboxProps): ReactElement {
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

export function Switch(props: ComponentProps<typeof RadixSwitch.Root>): ReactElement {
  return (
    <RadixSwitch.Root className={styles.switch} {...props}>
      <RadixSwitch.Thumb className={styles.thumb} />
    </RadixSwitch.Root>
  )
}
