import { createBrowserRouter } from 'react-router'
import { MiseEnPage } from './composants/MiseEnPage.jsx'
import { RouteProtegee } from './composants/RouteProtegee.jsx'
import { Catalogue } from './pages/Catalogue.jsx'
import { Classement } from './pages/Classement.jsx'
import { FicheQuiz } from './pages/FicheQuiz.jsx'
import { BientotDisponible } from './pages/BientotDisponible.jsx'
import { ErreurInattendue } from './pages/ErreurInattendue.jsx'
import { PageIntrouvable } from './pages/PageIntrouvable.jsx'

// Toutes les pages de l'application, au même endroit
export const routeur = createBrowserRouter([
  {
    element: <MiseEnPage />,
    errorElement: <ErreurInattendue />,
    children: [
      { index: true, element: <Catalogue /> },
      { path: 'quiz/:id', element: <FicheQuiz /> },
      { path: 'jouer/:id', element: <BientotDisponible titre="Jouer" /> },
      { path: 'classement', element: <Classement /> },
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
