import { lazy } from 'react'
import { createBrowserRouter, Navigate } from 'react-router'
import { Chargement } from './composants/Chargement.jsx'
import { MiseEnPage } from './composants/MiseEnPage.jsx'
import { RouteProtegee } from './composants/RouteProtegee.jsx'
import { Catalogue } from './pages/Catalogue.jsx'
import { Classement } from './pages/Classement.jsx'
import { Connexion } from './pages/Connexion.jsx'
import { Activer, Bienvenue, MotDePasseOublie, Reinitialiser } from './pages/MotDePasseOublie.jsx'
import { InvitationClasse } from './pages/InvitationClasse.jsx'
import { Invitation } from './pages/Invitation.jsx'
import { ErreurInattendue } from './pages/ErreurInattendue.jsx'
import { FicheQuiz } from './pages/FicheQuiz.jsx'
import { Inscription } from './pages/Inscription.jsx'
import { DevenirProfesseur } from './pages/DevenirProfesseur.jsx'
import { PageIntrouvable } from './pages/PageIntrouvable.jsx'
import { APropos } from './pages/APropos.jsx'
import { Annonces } from './pages/Annonces.jsx'
import { Cours } from './pages/Cours.jsx'
import { CoursDetail } from './pages/CoursDetail.jsx'
import { ProfilProf } from './pages/ProfilProf.jsx'
import { Conditions, Confidentialite } from './pages/Legal.jsx'
import { Surveillance } from './pages/Surveillance.jsx'

// ---------- Chargement à la demande (lazy) ----------
// Les pages publiques ci-dessus sont dans le fichier principal : c'est là qu'arrivent les visiteurs.
// Les autres groupes sont des fichiers séparés, téléchargés la première fois qu'on en a besoin.
const jeu = () => import('./pages/jeu.js')
const joueur = () => import('./pages/joueur/index.js')
const examen = () => import('./pages/examen/index.js')
const createur = () => import('./pages/createur/index.js')
const admin = () => import('./pages/admin/index.js')

// Pages publiques (jeu) : le routeur les télécharge pendant la navigation, avec la barre de chargement
const page = (groupe, nom) => ({ Component: async () => (await groupe())[nom] })

// Pages protégées : React.lazy ne télécharge qu'au moment d'AFFICHER la page,
// donc APRÈS <RouteProtegee> : un invité ne télécharge jamais le code de l'admin.
const protegee = (groupe, nom) => {
  const Composant = lazy(() => groupe().then((m) => ({ default: m[nom] })))
  return <Composant />
}

export const routeur = createBrowserRouter([
  {
    element: <MiseEnPage />,
    errorElement: <ErreurInattendue />,
    hydrateFallbackElement: <Chargement />,   // si on ouvre directement une page lazy (ex. /admin)
    children: [
      // Public, dans le fichier principal
      { index: true, element: <Catalogue /> },
      { path: 'quiz/:id', element: <FicheQuiz /> },
      { path: 'annonces', element: <Annonces /> },
      { path: 'classement', element: <Classement /> },
      { path: 'cours', element: <Cours /> },
      { path: 'cours/:id', element: <CoursDetail /> },
      { path: 'professeurs', element: <Navigate to="/cours?vue=profs" replace /> },
      { path: 'prof/:pseudo', element: <ProfilProf /> },
      { path: 'connexion', element: <Connexion /> },
      { path: 'inscription', element: <Inscription /> },
      { path: 'devenir-professeur', element: <DevenirProfesseur /> },
      { path: 'mot-de-passe-oublie', element: <MotDePasseOublie /> },
      { path: 'reinitialiser/:jeton', element: <Reinitialiser /> },
      { path: 'activer/:jeton', element: <Activer /> },
      { path: 'invitation/:code', element: <Invitation /> },
      { path: 'classe/:code', element: <InvitationClasse /> },
      { path: 'bienvenue/:jeton', element: <Bienvenue /> },
      { path: 'a-propos', element: <APropos /> },
      { path: 'confidentialite', element: <Confidentialite /> },
      { path: 'surveillance-des-examens', element: <Surveillance /> },
      { path: 'conditions', element: <Conditions /> },

      // Jouer : groupe « jeu »
      { path: 'jouer/:id', lazy: page(jeu, 'Preparation') },
      { path: 'partie/:id', lazy: page(jeu, 'Partie') },
      { path: 'partie/:id/resultat', lazy: page(jeu, 'Resultat') },
      { path: 'partage/:jeton', lazy: page(jeu, 'Partage') },

      { path: '*', element: <PageIntrouvable /> },
    ],
  },

  // ---------- Rejoindre une session en direct : public, sans compte, interface à part ----------
  { path: 'rejoindre', lazy: page(examen, 'SalleSession'), errorElement: <ErreurInattendue />, hydrateFallbackElement: <Chargement /> },
  { path: 'rejoindre/:code', lazy: page(examen, 'SalleSession'), errorElement: <ErreurInattendue />, hydrateFallbackElement: <Chargement /> },

  // ---------- La salle d'examen : une interface à part, sans en-tête ni barre latérale ----------
  {
    element: <RouteProtegee />,
    errorElement: <ErreurInattendue />,
    children: [{ path: 'examen/:id', element: protegee(examen, 'SalleExamen') }],
  },

  // ---------- L'espace du joueur : même gabarit à barre latérale que l'équipe ----------
  {
    element: <RouteProtegee />,
    errorElement: <ErreurInattendue />,
    children: [
      {
        element: protegee(joueur, 'GabaritJoueur'),
        children: [
          { path: 'profil', element: protegee(joueur, 'TableauJoueur') },
          { path: 'profil/compte', element: protegee(joueur, 'MonCompte') },
          { path: 'profil/examens', element: protegee(joueur, 'MesExamens') },
          { path: 'profil/classes', element: protegee(joueur, 'MesClasses') },
          { path: 'profil/devoirs', element: protegee(joueur, 'MesDevoirs') },
          { path: 'profil/messages', element: protegee(joueur, 'Messages') },
          { path: 'profil/abonnements', element: protegee(joueur, 'Abonnements') },
        ],
      },
    ],
  },

  // ---------- L'espace créateur et admin : son propre gabarit, avec la barre latérale ----------
  {
    element: <RouteProtegee roles={['CREATEUR', 'ADMIN']} />,
    errorElement: <ErreurInattendue />,
    children: [
      {
        element: protegee(createur, 'GabaritEspace'),
        children: [
          { path: 'createur', element: protegee(createur, 'MesQuiz') },
          { path: 'compte', element: protegee(createur, 'MonCompte') },
          { path: 'createur/nouveau', element: protegee(createur, 'NouveauQuiz') },
          { path: 'createur/rapports', element: protegee(createur, 'Rapports') },
          { path: 'createur/guide', element: protegee(createur, 'Guide') },
          { path: 'createur/profil', element: protegee(createur, 'ProfilPublic') },
          { path: 'createur/cours', element: protegee(createur, 'MesCours') },
          { path: 'createur/cours/:id', element: protegee(createur, 'EditeurCours') },
          { path: 'createur/abonnements', element: protegee(createur, 'Abonnements') },
          { path: 'createur/categories', element: protegee(createur, 'Categories') },
          { path: 'createur/examens', element: protegee(createur, 'Examens') },
          { path: 'createur/examens/:id', element: protegee(createur, 'Examen') },
          { path: 'createur/sessions', element: protegee(createur, 'Sessions') },
          { path: 'createur/sessions/:id', element: protegee(createur, 'Session') },
          { path: 'createur/classes', element: protegee(createur, 'Classes') },
          { path: 'createur/classes/:id', element: protegee(createur, 'Classe') },
          { path: 'createur/messages', element: protegee(createur, 'Messages') },
          { path: 'createur/quiz/:id', element: protegee(createur, 'EditeurQuiz') },
          { path: 'createur/quiz/:id/statistiques', element: protegee(createur, 'Statistiques') },
          {
            element: <RouteProtegee roles={['ADMIN']} />,
            children: [
              { path: 'admin', element: protegee(admin, 'TableauDeBord') },
              { path: 'admin/quiz', element: protegee(admin, 'AdminQuiz') },
              { path: 'admin/quiz/:id', element: protegee(admin, 'AdminQuizDetail') },
              { path: 'admin/utilisateurs', element: protegee(admin, 'Utilisateurs') },
              { path: 'admin/categories', element: <Navigate to="/createur/categories" replace /> },
              { path: 'admin/parties', element: protegee(admin, 'Parties') },
              { path: 'admin/demandes', element: protegee(admin, 'DemandesProfesseur') },
              { path: 'admin/annonces', element: protegee(admin, 'Annonces') },
              { path: 'admin/avis', element: protegee(admin, 'Avis') },
              { path: 'admin/signalements', element: protegee(admin, 'Signalements') },
              { path: 'admin/securite', element: protegee(admin, 'Securite') },
            ],
          },
        ],
      },
    ],
  },
])
