import type { ComponentProps, ReactElement } from 'react'
import styles from './CloseButton.module.css'
import { Icon } from './Icon'

export function CloseButton(props: ComponentProps<'button'>): ReactElement {
  return (
    <button className={styles.close} {...props}>
      <Icon name="close" />
    </button>
  )
}
