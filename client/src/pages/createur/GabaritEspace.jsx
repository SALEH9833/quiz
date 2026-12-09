import { Suspense } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useApi } from '../../hooks/useApi.js'
import { useSession } from '../../session/useSession.js'
import { Avatar } from '../../composants/Avatar.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MarqueLogo } from '../../composants/Logo.jsx'

const ROLES = { ADMIN: 'Administrateur', CREATEUR: 'Créateur' }

// Le gabarit de l'espace créateur et admin : une barre latérale organisée par groupes, comme un back-office
export function GabaritEspace() {
  const { utilisateur } = useSession()
  const { pathname } = useLocation()
  const admin = utilisateur.role === 'ADMIN'

  return (
    <div className="espace">
      <aside className="barre-laterale">
        <Link to="/" className="barre-logo">
          <MarqueLogo taille={32} />
          <span className="logo-nom">Quiz</span>
          <span className="barre-etiquette">Espace</span>
        </Link>

        {/* key : les compteurs se rechargent à chaque changement de page */}
        <nav className="barre-nav" aria-label="Espace">
          <Groupe titre="Mes quiz">
            <Lien to="/createur" icone="quiz" fin>Mes quiz</Lien>
            <Lien to="/createur/nouveau" icone="plus">Nouveau quiz</Lien>
            <Lien to="/createur/rapports" icone="rapport">Rapports</Lien>
          </Groupe>
          {admin && <Administration key={pathname} />}
          <Groupe titre="Le site">
            <Lien to="/" icone="accueil" fin>Les quiz</Lien>
            <Lien to="/classement" icone="trophee">Classements</Lien>
          </Groupe>
        </nav>

        <CarteUtilisateur utilisateur={utilisateur} role={ROLES[utilisateur.role]} />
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

function CarteUtilisateur({ utilisateur, role }) {
  const { deconnecter } = useSession()
  const naviguer = useNavigate()
  return (
    <div className="carte-utilisateur">
      <Link to="/profil" className="carte-utilisateur-lien">
        <Avatar utilisateur={utilisateur} />
        <span>
          <strong>{utilisateur.pseudo}</strong>
          <small>{role}</small>
        </span>
      </Link>
      <button type="button" className="bouton-icone" aria-label="Se déconnecter" title="Se déconnecter"
        onClick={() => { naviguer('/'); deconnecter() }}>
        <Icone nom="sortie" taille={18} />
      </button>
    </div>
  )
}
