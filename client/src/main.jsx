import '@fontsource-variable/nunito'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { routeur } from './routeur.jsx'
import { BandeauReseau } from './composants/BandeauReseau.jsx'
import { SessionProvider } from './session/SessionProvider.jsx'
import './index.css'
import { annoncerOnglet } from './outils/onglets.js'
import { suivreNavigation } from './outils/historique.js'

annoncerOnglet()   // pendant un examen, l'ouverture d'un autre onglet du site est un écart
suivreNavigation(routeur)   // le retour ramène à la page d'avant, au même endroit

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <SessionProvider>
      <RouterProvider router={routeur} />
      <BandeauReseau />
    </SessionProvider>
  </StrictMode>,
)
