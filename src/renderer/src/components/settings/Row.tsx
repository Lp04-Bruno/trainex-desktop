import { Switch } from 'radix-ui'
import { useId, type ReactElement, type ReactNode } from 'react'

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
      <Switch.Root
        id={id}
        className="switch"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-hint`}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
      >
        <Switch.Thumb className="switch__thumb" />
      </Switch.Root>
    </label>
  )
}
