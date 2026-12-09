import { Suspense } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useApi } from '../../hooks/useApi.js'
import { useSession } from '../../session/useSession.js'
import { Avatar } from '../../composants/Avatar.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MarqueLogo } from '../../composants/Logo.jsx'
import { accueilEspace } from '../../outils/espace.js'

const ROLES = { ADMIN: 'Administrateur', CREATEUR: 'Créateur' }

// Le gabarit de l'espace de l'équipe (créateurs et admins) : une barre latérale, rien du site public
export function GabaritEspace() {
  const { utilisateur } = useSession()
  const { pathname } = useLocation()
  const admin = utilisateur.role === 'ADMIN'

  return (
    <div className="espace">
      <aside className="barre-laterale">
        <Link to={accueilEspace(utilisateur)} className="barre-logo">
          <MarqueLogo taille={32} />
          <span className="logo-nom">Quiz</span>
          <span className="barre-etiquette">{admin ? 'Admin' : 'Créateur'}</span>
        </Link>

        {/* key : les compteurs se rechargent à chaque changement de page */}
        <nav className="barre-nav" aria-label="Espace">
          {admin && <Administration key={pathname} />}
          <Groupe titre="Création">
            <Lien to="/createur" icone="quiz" fin>Mes quiz</Lien>
            <Lien to="/createur/nouveau" icone="plus">Nouveau quiz</Lien>
            <Lien to="/createur/rapports" icone="rapport">Rapports</Lien>
          </Groupe>
        </nav>

        <BlocCompte utilisateur={utilisateur} role={ROLES[utilisateur.role]} />
      </aside>

      <main className="espace-contenu">
        <Suspense fallback={<Chargement />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}

function Administration() {
  const aValider = useApi('/admin/quiz?statut=SOUMIS')
  return (
    <Groupe titre="Administration">
      <Lien to="/admin" icone="graphique" fin>Tableau de bord</Lien>
      <Lien to="/admin/quiz" icone="bouclier" compteur={aValider.donnees?.length}>Quiz à valider</Lien>
      <Lien to="/admin/utilisateurs" icone="utilisateurs">Utilisateurs</Lien>
      <Lien to="/admin/categories" icone="etiquette">Catégories</Lien>
      <Lien to="/admin/parties" icone="liste">Scores</Lien>
    </Groupe>
  )
}

function Groupe({ titre, children }) {
  return (
    <div className="barre-groupe">
      <p className="barre-titre">{titre}</p>
      {children}
    </div>
  )
}

function Lien({ to, icone, fin = false, compteur, children }) {
  return (
    <NavLink to={to} end={fin} className="barre-lien">
      <Icone nom={icone} taille={18} />
      <span>{children}</span>
      {compteur > 0 && <span className="compteur">{compteur}</span>}
    </NavLink>
  )
}

// En bas de la barre : qui est connecté, et les deux actions du compte, bien visibles
function BlocCompte({ utilisateur, role }) {
  const { deconnecter } = useSession()
  const naviguer = useNavigate()
  return (
    <div className="bloc-compte">
      <div className="carte-utilisateur">
        <Avatar utilisateur={utilisateur} />
        <span>
          <strong>{utilisateur.pseudo}</strong>
          <small>{role}</small>
        </span>
      </div>
      <Lien to="/compte" icone="compte">Mon compte</Lien>
      <button type="button" className="barre-lien barre-lien-sortie" onClick={() => { naviguer('/connexion'); deconnecter() }}>
        <Icone nom="sortie" taille={18} />
        <span>Se déconnecter</span>
      </button>
    </div>
  )
}
