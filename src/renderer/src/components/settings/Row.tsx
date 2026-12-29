import { Switch } from 'radix-ui'
import { useId, type ComponentProps, type ReactElement, type ReactNode } from 'react'

type RowProps = { title: string; hint?: ReactNode; children?: ReactNode }

/** One setting: what it is on the left, its control on the right. */
export function Row({ title, hint, children }: RowProps): ReactElement {
  return (
    <div className="setting">
      <div className="setting__text">
        <div>{title}</div>
        {hint && <div className="hint">{hint}</div>}
      </div>
      {children}
    </div>
  )
}

export function Toggle(props: ComponentProps<typeof Switch.Root>): ReactElement {
  return (
    <Switch.Root className="switch" {...props}>
      <Switch.Thumb className="switch__thumb" />
    </Switch.Root>
  )
}

type SwitchRowProps = {
  title: string
  hint: string
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}

/** The whole row can be clicked. */
export function SwitchRow(props: SwitchRowProps): ReactElement {
  const { title, hint, checked, disabled, onChange } = props
  const id = useId()
  return (
    <label className={disabled ? 'setting setting--off' : 'setting'} htmlFor={id}>
      <span className="setting__text">
        <span id={`${id}-title`}>{title}</span>
        <span id={`${id}-hint`} className="hint">
          {hint}
        </span>
      </span>
      <Toggle
        id={id}
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-hint`}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
      />
    </label>
  )
}
