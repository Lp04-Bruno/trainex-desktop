import { useEffect, type ReactElement } from 'react'
import { Planner } from './components/planner/Planner'
import { SettingsPage } from './components/settings/SettingsPage'
import { Toast } from './components/Toast'
import { TopBar } from './components/TopBar'
import { useView } from './stores/view'

function App(): ReactElement {
  const view = useView((s) => s.view)
  useEffect(() => void window.api.pageDrawn(), [])

  return (
    <div className="app-shell">
      <Toast />
      <TopBar />
      {view === 'settings' ? <SettingsPage /> : <Planner />}
    </div>
  )
}

export default App
