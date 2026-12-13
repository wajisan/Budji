import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './shared/theme/tokens.css'
import './shared/theme/base.css'
import './shared/theme/ui.css'
import { startTheme } from './shared/theme/theme'
import { App } from './app/App'

startTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
