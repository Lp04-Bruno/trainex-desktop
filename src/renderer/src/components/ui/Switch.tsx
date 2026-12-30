import { Switch as RadixSwitch } from 'radix-ui'
import type { ComponentProps, ReactElement } from 'react'
import styles from './Switch.module.css'

export function Switch(props: ComponentProps<typeof RadixSwitch.Root>): ReactElement {
  return (
    <RadixSwitch.Root className={styles.switch} {...props}>
      <RadixSwitch.Thumb className={styles.thumb} />
    </RadixSwitch.Root>
  )
}
