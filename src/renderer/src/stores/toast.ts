import { create } from 'zustand'

type Kind = 'error' | 'success' | 'info'

type ToastState = {
  toast: { kind: Kind; message: string } | null
  visible: boolean
}

export const useToast = create<ToastState>(() => ({ toast: null, visible: false }))

let timer: number | undefined

export function showToast(kind: Kind, message: string): void {
  window.clearTimeout(timer)
  useToast.setState({ toast: { kind, message }, visible: true })
  timer = window.setTimeout(hideToast, 6_000)
}

export function holdToast(): void {
  if (useToast.getState().visible) window.clearTimeout(timer)
}

export function releaseToast(): void {
  if (!useToast.getState().visible) return
  window.clearTimeout(timer)
  timer = window.setTimeout(hideToast, 3_000)
}

export function hideToast(): void {
  if (!useToast.getState().visible) return
  window.clearTimeout(timer)
  useToast.setState({ visible: false })
  timer = window.setTimeout(() => useToast.setState({ toast: null }), 250)
}
