import type { ComponentProps, ReactElement } from 'react'
import styles from './Button.module.css'

type Props = Omit<ComponentProps<'button'>, 'className'> & {
  variant?: 'ghost' | 'link' | 'danger'
  iconOnly?: boolean
  marked?: boolean
}

export function Button({ variant, iconOnly, marked, ...props }: Props): ReactElement {
  const classes = [
    styles.button,
    variant && styles[variant],
    iconOnly && styles.iconOnly,
    marked && styles.marked
  ]
  return <button className={classes.filter(Boolean).join(' ')} {...props} />
}
