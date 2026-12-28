import { ToggleGroup } from 'radix-ui'
import type { ReactElement } from 'react'

type Props<T extends string> = {
  label: string
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (value: T) => void
}

/** One choice out of a few, all visible. Moves with the arrow keys. */
export function Segments<T extends string>(props: Props<T>): ReactElement {
  const { label, value, options, onChange } = props
  return (
    <ToggleGroup.Root
      className="segments"
      type="single"
      aria-label={label}
      value={value}
      // Radix reports '' when the active option is pressed again; one always stays chosen
      onValueChange={(next) => next && onChange(next as T)}
    >
      {options.map((option) => (
        <ToggleGroup.Item key={option.value} className="segments__item" value={option.value}>
          {option.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  )
}
