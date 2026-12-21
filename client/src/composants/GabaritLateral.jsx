import { Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate, useNavigation } from 'react-router'
import { useSession } from '../session/useSession.js'
import { Avatar } from './Avatar.jsx'
import { Chargement } from './Chargement.jsx'
import { Icone } from './Icone.jsx'
import { MarqueLogo } from './Logo.jsx'
import { libelleRole } from '../outils/espace.js'
import { BarreOnglets } from './MiseEnPage.jsx'


// Le gabarit commun à tous les espaces connectés (joueur, créateur, admin) :
// une barre latérale à gauche (logo, groupes de liens, le compte en bas) et la page à droite.
// onglets : sur téléphone, la barre d'onglets du site en bas de l'écran (espace du joueur et de l'élève)
export function GabaritLateral({ accueil, lienCompte, lienSite = false, onglets = false, children }) {
  const { utilisateur } = useSession()
  const enCours = useNavigation().state === 'loading'
  // Sur téléphone, la barre latérale devient un menu qui glisse depuis la gauche (bouton ☰)
  const [menuOuvert, setMenuOuvert] = useState(false)

  useEffect(() => {
    if (!menuOuvert) return undefined
    const echap = (e) => { if (e.key === 'Escape') setMenuOuvert(false) }
    document.addEventListener('keydown', echap)
    document.body.classList.add('sans-defilement')
    return () => { document.removeEventListener('keydown', echap); document.body.classList.remove('sans-defilement') }
  }, [menuOuvert])

  // Un clic sur un lien du menu (ou « Se déconnecter ») le referme
  const fermerSurLien = (e) => { if (e.target.closest('a, button')) setMenuOuvert(false) }

  return (
    <div className={`espace${menuOuvert ? ' menu-ouvert' : ''}${onglets ? ' espace-onglets' : ''}`}>
      {enCours && <div className="barre-chargement" role="progressbar" aria-label="Chargement de la page" />}
      <header className="barre-mobile">
        <Link to={accueil} className="barre-logo">
          <MarqueLogo taille={30} />
          <span className="logo-nom">Quiz</span>
        </Link>
        <button type="button" className="bouton-menu" aria-label="Ouvrir le menu" aria-expanded={menuOuvert} aria-controls="menu-espace"
          onClick={() => setMenuOuvert(true)}>
          <Icone nom="menu" taille={22} />
        </button>
      </header>
      <div className="voile-menu" aria-hidden="true" onClick={() => setMenuOuvert(false)} />
      <aside className="barre-laterale" id="menu-espace" onClick={fermerSurLien}>
        <div className="barre-haut">
          <Link to={accueil} className="barre-logo">
            <MarqueLogo taille={32} />
            <span className="logo-nom">Quiz</span>
          </Link>
          <button type="button" className="bouton-menu bouton-fermer-menu" aria-label="Fermer le menu" onClick={() => setMenuOuvert(false)}>
            <Icone nom="faux" taille={22} />
          </button>
        </div>
        <nav className="barre-nav" aria-label="Menu">{children}</nav>
        <BlocCompte utilisateur={utilisateur} lienCompte={lienCompte} lienSite={lienSite} />
      </aside>
      <main className="espace-contenu">
        <Suspense fallback={<Chargement />}>
          <Outlet />
        </Suspense>
      </main>
      {onglets && <BarreOnglets />}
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
function BlocCompte({ utilisateur, lienCompte, lienSite }) {
  const { deconnecter } = useSession()
  const naviguer = useNavigate()
  return (
    <div className="bloc-compte">
      <div className="carte-utilisateur">
        <Avatar utilisateur={utilisateur} />
        <span>
          <strong>{utilisateur.pseudo}</strong>
          <small>{libelleRole(utilisateur)}</small>
        </span>
      </div>
      {/* L'équipe peut aller voir le site public ; un bouton « Retour à mon espace » l'y attend */}
      {lienSite && <Lien to="/" icone="site" fin>Voir le site</Lien>}
      <Lien to={lienCompte} icone="compte" fin>Mon compte</Lien>
      <button type="button" className="barre-lien barre-lien-sortie" onClick={() => { naviguer('/'); deconnecter() }}>
        <Icone nom="sortie" taille={18} />
        <span>Se déconnecter</span>
      </button>
    </div>
  )
}
