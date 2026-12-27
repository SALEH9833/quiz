import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { routeur } from './routeur.jsx'
import { BandeauReseau } from './composants/BandeauReseau.jsx'
import { BandeauMiseAJour, SuggestionInstallation } from './composants/Application.jsx'
import { enregistrerApplication } from './outils/pwa.js'
import { SessionProvider } from './session/SessionProvider.jsx'
import { annoncerOnglet } from './outils/onglets.js'
import { suivreNavigation } from './outils/historique.js'

// L'application elle-même, chargée une fois le dictionnaire de la langue prêt (voir main.jsx) :
// les textes calculés au chargement des fichiers (listes de niveaux, menus…) sont donc déjà traduits.
export function demarrer() {
  annoncerOnglet()   // pendant un examen, l'ouverture d'un autre onglet du site est un écart
  suivreNavigation(routeur)   // le retour ramène à la page d'avant, au même endroit
  enregistrerApplication()    // l'application installable (PWA) et les notifications

  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <SessionProvider>
        <RouterProvider router={routeur} />
        <BandeauReseau />
        <BandeauMiseAJour />
        <SuggestionInstallation routeur={routeur} />
      </SessionProvider>
    </StrictMode>,
  )
}
