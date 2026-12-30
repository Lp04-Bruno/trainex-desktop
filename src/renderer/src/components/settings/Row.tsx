import { useId, type ReactElement, type ReactNode } from 'react'
import { Switch } from '../ui/Switch'

type RowProps = { title: string; hint?: ReactNode; children?: ReactNode }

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
  hint?: string
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}

export function SwitchRow(props: SwitchRowProps): ReactElement {
  const { title, hint, checked, disabled, onChange } = props
  const id = useId()
  return (
    <label className={disabled ? 'setting setting--off' : 'setting'} htmlFor={id}>
      <span className="setting__text">
        <span id={`${id}-title`}>{title}</span>
        {hint && (
          <span id={`${id}-hint`} className="hint">
            {hint}
          </span>
        )}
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
