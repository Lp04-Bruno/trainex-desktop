import { useEffect, type ReactElement } from 'react'
import { Planner } from './components/planner/Planner'
import { SettingsPage } from './components/settings/SettingsPage'
import { Setup } from './components/Setup'
import { Toast } from './components/Toast'
import { TopBar } from './components/TopBar'
import { keepFocus } from './lib/focus'
import { useSchedule } from './stores/schedule'
import { useSettings } from './stores/settings'
import { useNeedsSetup, useView } from './stores/view'

function App(): ReactElement {
  const view = useView((s) => s.view)
  const needsSetup = useNeedsSetup()
  const animations = useSettings((s) => s.animations)
  useEffect(() => void window.api.pageDrawn(), [])
  // On the root, since popovers are drawn outside of the app
  useEffect(() => {
    document.documentElement.classList.toggle('no-animations', !animations)
  }, [animations])
  useKeepFocus()

  return (
    <div className="app-shell">
      <Toast />
      <TopBar />
      {view === 'settings' ? <SettingsPage /> : needsSetup ? <Setup /> : <Planner />}
    </div>
  )
}

/** A button may take itself off the screen. The keyboard then goes on in what it has opened. */
function useKeepFocus(): void {
  const { view, period } = useView()
  const dayKey = useSchedule((s) => s.selectedDayKey)
  const needsSetup = useNeedsSetup()
  useEffect(keepFocus, [view, period, dayKey, needsSetup])
}

export default App
