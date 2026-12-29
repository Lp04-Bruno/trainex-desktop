import { create } from 'zustand'
import type { UpdateState } from '../../../shared/api'
import { showToast } from './toast'

export const useUpdate = create<UpdateState>(() => ({ installed: '', phase: 'unknown' }))

/** Whether there is something to do for the user. */
export const isWaiting = ({ phase }: UpdateState): boolean =>
  phase === 'available' || phase === 'ready'

export function followUpdates(): void {
  window.api.onUpdate((update) => {
    const before = useUpdate.getState()
    // Replaced, since not every state has all of the fields
    useUpdate.setState(update, true)
    // Not if the user has just searched for it and sees the answer
    if (update.phase !== 'available' || before.phase === 'checking') return
    if (update.newer === before.newer) return
    showToast(
      'info',
      `Version ${update.newer} ist verfügbar. Du kannst sie in den Einstellungen installieren.`
    )
  })
}
