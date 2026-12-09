import { Suspense } from 'react'
import { Link, NavLink, Outlet, useNavigate, useNavigation } from 'react-router'
import { useSession } from '../session/useSession.js'
import { Avatar } from './Avatar.jsx'
import { Chargement } from './Chargement.jsx'
import { Icone } from './Icone.jsx'
import { MarqueLogo } from './Logo.jsx'

const ROLES = { ADMIN: 'Administrateur', CREATEUR: 'Créateur', JOUEUR: 'Joueur' }

// Le gabarit commun à tous les espaces connectés (joueur, créateur, admin) :
// une barre latérale à gauche (logo, groupes de liens, le compte en bas) et la page à droite
export function GabaritLateral({ accueil, etiquette, lienCompte, children }) {
  const { utilisateur } = useSession()
  const enCours = useNavigation().state === 'loading'
  return (
    <div className="espace">
      {enCours && <div className="barre-chargement" role="progressbar" aria-label="Chargement de la page" />}
      <aside className="barre-laterale">
        <Link to={accueil} className="barre-logo">
          <MarqueLogo taille={32} />
          <span className="logo-nom">Quiz</span>
          <span className="barre-etiquette">{etiquette}</span>
        </Link>
        <nav className="barre-nav" aria-label="Menu">{children}</nav>
        <BlocCompte utilisateur={utilisateur} lienCompte={lienCompte} />
      </aside>
      <main className="espace-contenu">
        <Suspense fallback={<Chargement />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}

export function Groupe({ titre, children }) {
  return (
    <div className="barre-groupe">
      <p className="barre-titre">{titre}</p>
      {children}
    </div>
  )
}

export function Lien({ to, icone, fin = false, compteur, children }) {
  return (
    <NavLink to={to} end={fin} className="barre-lien">
      <Icone nom={icone} taille={18} />
      <span>{children}</span>
      {compteur > 0 && <span className="compteur">{compteur}</span>}
    </NavLink>
  )
}

// En bas de la barre : qui est connecté, et les deux actions du compte, bien visibles
function BlocCompte({ utilisateur, lienCompte }) {
  const { deconnecter } = useSession()
  const naviguer = useNavigate()
  return (
    <div className="bloc-compte">
      <div className="carte-utilisateur">
        <Avatar utilisateur={utilisateur} />
        <span>
          <strong>{utilisateur.pseudo}</strong>
          <small>{ROLES[utilisateur.role]}</small>
        </span>
      </div>
      <Lien to={lienCompte} icone="compte" fin>Mon compte</Lien>
      <button type="button" className="barre-lien barre-lien-sortie" onClick={() => { naviguer('/'); deconnecter() }}>
        <Icone nom="sortie" taille={18} />
        <span>Se déconnecter</span>
      </button>
    </div>
  )
}
