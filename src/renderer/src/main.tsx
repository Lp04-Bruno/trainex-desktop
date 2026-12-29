import './styles/tokens.css'
import './styles/base.css'
import './styles/controls.css'
import './styles/planner.css'
import './styles/settings.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { connect } from './stores/connect'

void connect().finally(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>
  )
)
