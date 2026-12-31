import type { ComponentProps, ReactElement } from 'react'
import { classes } from '../../lib/dom'
import styles from './Button.module.css'
import { Icon } from './Icon'

type Props = Omit<ComponentProps<'button'>, 'className'> & {
  variant?: 'ghost' | 'link' | 'danger'
  iconOnly?: boolean
  marked?: boolean
}

export function Button({ variant, iconOnly, marked, ...props }: Props): ReactElement {
  const look = classes(
    styles.button,
    variant && styles[variant],
    iconOnly && styles.iconOnly,
    marked && styles.marked
  )
  return <button className={look} {...props} />
}

export function CloseButton(props: ComponentProps<'button'>): ReactElement {
  return (
    <button className={styles.close} {...props}>
      <Icon name="close" />
    </button>
  )
}
