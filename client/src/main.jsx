import '@fontsource-variable/hanken-grotesk'
import '@fontsource/instrument-serif/400-italic.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { routeur } from './routeur.jsx'
import { SessionProvider } from './session/SessionProvider.jsx'
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <SessionProvider>
      <RouterProvider router={routeur} />
    </SessionProvider>
  </StrictMode>,
)
