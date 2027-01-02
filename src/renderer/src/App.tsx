import { useEffect, type ReactElement } from 'react'
import { Planner } from './components/planner/Planner'
import { SettingsPage } from './components/settings/SettingsPage'
import { Search } from './components/Search'
import { Setup } from './components/Setup'
import { Toast } from './components/Toast'
import { TopBar } from './components/TopBar'
import { WhatsNew } from './components/WhatsNew'
import { keepFocus } from './lib/dom'
import { useSchedule } from './stores/schedule'
import { useSettings } from './stores/settings'
import { useNeedsSetup, useView } from './stores/view'

function App(): ReactElement {
  const view = useView((s) => s.view)
  const needsSetup = useNeedsSetup()
  const animations = useSettings((s) => s.animations)
  useEffect(() => void window.api.pageDrawn(), [])
  useEffect(() => {
    document.documentElement.classList.toggle('no-animations', !animations)
  }, [animations])
  useKeepFocus()

  return (
    <>
      <Toast />
      <TopBar />
      {view === 'settings' ? <SettingsPage /> : needsSetup ? <Setup /> : <Planner />}
      <Search />
      <WhatsNew />
    </>
  )
}

function useKeepFocus(): void {
  const { view, period } = useView()
  const dayKey = useSchedule((s) => s.selectedDayKey)
  const needsSetup = useNeedsSetup()
  useEffect(keepFocus, [view, period, dayKey, needsSetup])
}

export default App
