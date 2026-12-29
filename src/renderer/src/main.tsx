import './styles/tokens.css'
import './styles/base.css'
import './styles/controls.css'
import './styles/planner.css'
import './styles/settings.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { connect } from './stores/connect'

// The window is shown once the app is drawn, so it opens with the schedule already in it
void connect().finally(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>
  )
)
