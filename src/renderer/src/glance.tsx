import './styles/tokens.css'
import './styles/base.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Glance } from './components/Glance'
import { showSchedule, useClock } from './stores/schedule'

async function connect(): Promise<void> {
  const { animations } = await window.api.getSettings()
  document.documentElement.classList.toggle('no-animations', !animations)
  showSchedule(await window.api.getSchedule())
}

window.addEventListener('keydown', ({ key }) => {
  if (key === 'Escape') window.close()
})
window.setInterval(() => useClock.setState({ nowMs: Date.now() }), 60_000)

void connect().finally(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Glance />
    </StrictMode>
  )
)
