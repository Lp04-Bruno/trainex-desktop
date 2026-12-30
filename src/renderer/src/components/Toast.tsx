import { useEffect, type ReactElement, type SyntheticEvent } from 'react'
import { keepFocus } from '../lib/focus'
import { hideToast, holdToast, releaseToast, useToast } from '../stores/toast'
import { Icon } from './Icon'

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
      className={visible ? `toast toast--show toast--${toast.kind}` : `toast toast--${toast.kind}`}
      inert={!visible}
      onMouseEnter={holdToast}
      onMouseLeave={releaseUnlessUsed}
      onFocus={holdToast}
      onBlur={releaseUnlessUsed}
    >
      <div className="toast__text" role="alert">
        {toast.message}
      </div>
      <button className="toast__close" onClick={hideToast} aria-label="Meldung schließen">
        <Icon name="close" />
      </button>
    </div>
  )
}
