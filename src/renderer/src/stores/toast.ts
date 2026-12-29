import { create } from 'zustand'

type Kind = 'error' | 'success' | 'info'

type ToastState = {
  toast: { kind: Kind; message: string } | null
  /** False while the message slides out */
  visible: boolean
}

export const useToast = create<ToastState>(() => ({ toast: null, visible: false }))

let timer: number | undefined

export function showToast(kind: Kind, message: string): void {
  window.clearTimeout(timer)
  useToast.setState({ toast: { kind, message }, visible: true })
  timer = window.setTimeout(hideToast, 6_000)
}

export function hideToast(): void {
  window.clearTimeout(timer)
  useToast.setState({ visible: false })
  timer = window.setTimeout(() => useToast.setState({ toast: null }), 250)
}
