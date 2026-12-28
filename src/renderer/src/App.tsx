import React from 'react'
import { Planner } from './components/planner/Planner'
import { SettingsPage } from './components/settings/SettingsPage'
import { Toast } from './components/Toast'
import { TopBar } from './components/TopBar'
import { connect } from './stores/connect'
import { useView } from './stores/view'

function App(): React.ReactElement {
  const view = useView((s) => s.view)
  React.useEffect(connect, [])

  return (
    <div className="app-shell">
      <Toast />
      <TopBar />
      {view === 'settings' ? <SettingsPage /> : <Planner />}
    </div>
  )
}

export default App
