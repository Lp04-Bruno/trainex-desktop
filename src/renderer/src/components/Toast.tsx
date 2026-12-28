import type { ReactElement } from 'react'
import { useToast } from '../stores/toast'

export function Toast(): ReactElement | null {
  const { toast, visible } = useToast()
  if (!toast) return null
  return (
    <div
      className={visible ? `toast toast--show toast--${toast.kind}` : `toast toast--${toast.kind}`}
      role="alert"
    >
      {toast.message}
    </div>
  )
}
