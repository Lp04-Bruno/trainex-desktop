import type { ComponentProps, ReactElement } from 'react'
import styles from './Display.module.css'

export function Hint(props: Omit<ComponentProps<'span'>, 'className'>): ReactElement {
  return <span className={styles.hint} {...props} />
}

export function ErrorText(props: Omit<ComponentProps<'span'>, 'className'>): ReactElement {
  return <span className={styles.error} {...props} />
}

export function ByWidth({ long, short }: { long: string; short: string }): ReactElement {
  return (
    <>
      <span className={styles.long}>{long}</span>
      <span className={styles.short}>{short}</span>
    </>
  )
}

export function Progress({ percent }: { percent: number }): ReactElement {
  return (
    <span className={styles.progress}>
      <span style={{ width: `${percent}%` }} />
    </span>
  )
}
