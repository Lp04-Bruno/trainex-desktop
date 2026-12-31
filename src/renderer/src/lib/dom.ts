import { useState, type FormEvent } from 'react'
import { useSync } from '../stores/sync'

export const classes = (...names: (string | false | undefined)[]): string =>
  names.filter(Boolean).join(' ')

export function focusPage(): void {
  document.querySelector('main')?.focus({ preventScroll: true })
}

export function keepFocus(): void {
  if (document.activeElement === document.body) focusPage()
}

export function useSubmit(
  send: () => Promise<string | null>,
  onDone: () => void
): { error: string | null; submit: (event: FormEvent) => Promise<void> } {
  const [error, setError] = useState<string | null>(null)
  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    if (useSync.getState().busy) return
    setError(null)
    const failure = await send()
    setError(failure)
    if (!failure) onDone()
  }
  return { error, submit }
}
