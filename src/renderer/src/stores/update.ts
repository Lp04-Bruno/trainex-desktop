import { create } from 'zustand'
import type { UpdateState } from '../../../shared/api'
import { showToast } from './toast'

export const useUpdate = create<UpdateState>(() => ({ installed: '', phase: 'unknown' }))

export const isWaiting = ({ phase, old }: UpdateState): boolean =>
  phase === 'available' || phase === 'ready' || old !== undefined

export function followUpdates(): void {
  window.api.onUpdate((update) => {
    const before = useUpdate.getState()
    useUpdate.setState(update, true)
    if (update.old && !before.old) {
      showToast(
        'info',
        `Die alte Version ${update.old} ist noch installiert. Du kannst sie in den Einstellungen entfernen.`
      )
    }
    if (update.phase === 'latest' && before.phase === 'checking') {
      showToast('success', 'Du verwendest bereits die neueste Version.')
    }
    if (update.phase !== 'available' || before.phase === 'checking') return
    if (update.newer === before.newer) return
    showToast(
      'info',
      `Version ${update.newer} ist verfügbar. Du kannst sie in den Einstellungen installieren.`
    )
  })
}
