import { create } from 'zustand'
import type { UpdateState } from '../../../shared/api'
import { showToast } from './toast'

export const useUpdate = create<UpdateState>(() => ({ installed: '', phase: 'unknown' }))

export const isWaiting = ({ phase }: UpdateState): boolean =>
  phase === 'available' || phase === 'ready'

export function followUpdates(openUpdate: () => void): void {
  window.api.on.update((update) => {
    const before = useUpdate.getState()
    useUpdate.setState(update, true)
    if (update.phase === 'latest' && before.phase === 'checking') {
      showToast('success', 'Du verwendest bereits die neueste Version.')
    }
    if (update.phase !== 'available' || before.phase === 'checking') return
    if (update.newer === before.newer) return
    showToast('info', `Version ${update.newer} ist verfügbar.`, {
      label: 'Ansehen',
      run: openUpdate
    })
  })
}
