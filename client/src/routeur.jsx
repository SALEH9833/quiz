import { createBrowserRouter } from 'react-router'
import { MiseEnPage } from './composants/MiseEnPage.jsx'
import { RouteProtegee } from './composants/RouteProtegee.jsx'
import { Accueil } from './pages/Accueil.jsx'
import { BientotDisponible } from './pages/BientotDisponible.jsx'
import { ErreurInattendue } from './pages/ErreurInattendue.jsx'
import { PageIntrouvable } from './pages/PageIntrouvable.jsx'

// Toutes les pages de l'application, au même endroit
export const routeur = createBrowserRouter([
  {
    element: <MiseEnPage />,
    errorElement: <ErreurInattendue />,
    children: [
      { index: true, element: <Accueil /> },
      { path: 'classement', element: <BientotDisponible titre="Classement" /> },
      { path: 'connexion', element: <BientotDisponible titre="Connexion" /> },
      { path: 'inscription', element: <BientotDisponible titre="Inscription" /> },

      // Connecté
      {
        element: <RouteProtegee />,
        children: [{ path: 'profil', element: <BientotDisponible titre="Mon profil" /> }],
      },
      // Créateur ou admin
      {
        element: <RouteProtegee roles={['CREATEUR', 'ADMIN']} />,
        children: [{ path: 'createur', element: <BientotDisponible titre="Mes quiz" /> }],
      },
      // Admin
      {
        element: <RouteProtegee roles={['ADMIN']} />,
        children: [{ path: 'admin', element: <BientotDisponible titre="Administration" /> }],
      },

      { path: '*', element: <PageIntrouvable /> },
    ],
  },
])
