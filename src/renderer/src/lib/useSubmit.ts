import { useState, type FormEvent } from 'react'
import { useSync } from '../stores/sync'

/** Sends a login. What went wrong stays until the next attempt, since nobody watches for that long. */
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
