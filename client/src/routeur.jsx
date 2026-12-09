import { createBrowserRouter } from 'react-router'
import { MiseEnPage } from './composants/MiseEnPage.jsx'
import { RouteProtegee } from './composants/RouteProtegee.jsx'
import { Catalogue } from './pages/Catalogue.jsx'
import { Classement } from './pages/Classement.jsx'
import { Connexion } from './pages/Connexion.jsx'
import { FicheQuiz } from './pages/FicheQuiz.jsx'
import { Inscription } from './pages/Inscription.jsx'
import { Partage } from './pages/Partage.jsx'
import { Partie } from './pages/Partie.jsx'
import { Preparation } from './pages/Preparation.jsx'
import { Profil } from './pages/Profil.jsx'
import { Resultat } from './pages/Resultat.jsx'
import { EditeurQuiz } from './pages/createur/EditeurQuiz.jsx'
import { MesQuiz } from './pages/createur/MesQuiz.jsx'
import { NouveauQuiz } from './pages/createur/NouveauQuiz.jsx'
import { Statistiques } from './pages/createur/Statistiques.jsx'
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
      { path: 'jouer/:id', element: <Preparation /> },
      { path: 'partie/:id', element: <Partie /> },
      { path: 'partie/:id/resultat', element: <Resultat /> },
      { path: 'partage/:jeton', element: <Partage /> },
      { path: 'classement', element: <Classement /> },
      { path: 'connexion', element: <Connexion /> },
      { path: 'inscription', element: <Inscription /> },

      // Connecté
      {
        element: <RouteProtegee />,
        children: [{ path: 'profil', element: <Profil /> }],
      },
      // Créateur ou admin
      {
        element: <RouteProtegee roles={['CREATEUR', 'ADMIN']} />,
        children: [
          { path: 'createur', element: <MesQuiz /> },
          { path: 'createur/nouveau', element: <NouveauQuiz /> },
          { path: 'createur/quiz/:id', element: <EditeurQuiz /> },
          { path: 'createur/quiz/:id/statistiques', element: <Statistiques /> },
        ],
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
