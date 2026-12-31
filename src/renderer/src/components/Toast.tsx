import { useEffect, type ReactElement, type SyntheticEvent } from 'react'
import { classes, keepFocus } from '../lib/dom'
import { hideToast, holdToast, releaseToast, useToast } from '../stores/toast'
import styles from './Toast.module.css'
import { CloseButton } from './ui/Button'

function releaseUnlessUsed(event: SyntheticEvent): void {
  if (!event.currentTarget.matches(':hover, :focus-within')) releaseToast()
}

export function Toast(): ReactElement | null {
  const { toast, visible } = useToast()
  useEffect(keepFocus, [toast])
  if (!toast) return null
  return (
    <div
      key={toast.message}
      className={classes(styles.toast, visible && styles.show, styles[toast.kind])}
      inert={!visible}
      onMouseEnter={holdToast}
      onMouseLeave={releaseUnlessUsed}
      onFocus={holdToast}
      onBlur={releaseUnlessUsed}
    >
      <div className={styles.text} role="alert">
        {toast.message}
      </div>
      <CloseButton onClick={hideToast} aria-label="Meldung schließen" />
    </div>
  )
}
