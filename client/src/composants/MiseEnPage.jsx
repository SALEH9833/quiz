import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate, useNavigation } from 'react-router'
import { useSession } from '../session/useSession.js'
import { Avatar } from './Avatar.jsx'
import { Icone } from './Icone.jsx'
import { Logo } from './Logo.jsx'

// Le gabarit des pages publiques (joueurs et invités) : en-tête, contenu, pied de page
export function MiseEnPage() {
  // Pendant qu'une page lazy se télécharge, une fine barre s'anime en haut de l'écran
  const enCours = useNavigation().state === 'loading'
  return (
    <div className="application">
      {enCours && <div className="barre-chargement" role="progressbar" aria-label="Chargement de la page" />}
      <EnTete />
      <main className="contenu">
        <Outlet />
      </main>
      <PiedDePage />
    </div>
  )
}

function EnTete() {
  const { utilisateur } = useSession()
  const espace = utilisateur && ['CREATEUR', 'ADMIN'].includes(utilisateur.role)

  return (
    <header className="entete">
      <Logo />
      <RechercheRapide />
      <nav className="navigation" aria-label="Navigation principale">
        <NavLink to="/" end>Les quiz</NavLink>
        <NavLink to="/classement">Classements</NavLink>
        {espace && <NavLink to={utilisateur.role === 'ADMIN' ? '/admin' : '/createur'}>Mon espace</NavLink>}
      </nav>
      <div className="compte">
        {utilisateur === undefined ? null : utilisateur ? (
          <Link to="/profil" className="pilule-compte">
            <Avatar utilisateur={utilisateur} />
            <span>{utilisateur.pseudo}</span>
          </Link>
        ) : (
          <>
            <Link to="/connexion" className="bouton-rond" aria-label="Connexion" title="Connexion">
              <Icone nom="utilisateur" />
            </Link>
            <Link to="/inscription" className="bouton bouton-pilule">
              S’inscrire <span className="pastille-citron">gratuit</span>
            </Link>
          </>
        )}
      </div>
    </header>
  )
}

// La recherche de l'en-tête envoie vers le catalogue filtré (/?q=…)
function RechercheRapide() {
  const [texte, setTexte] = useState('')
  const naviguer = useNavigate()
  function chercher(e) {
    e.preventDefault()
    const q = texte.trim()
    naviguer(q ? `/?q=${encodeURIComponent(q)}#les-quiz` : '/#les-quiz')
    setTexte('')
  }
  return (
    <form className="recherche-rapide" role="search" onSubmit={chercher}>
      <Icone nom="recherche" taille={18} />
      <input type="search" placeholder="Chercher un quiz" aria-label="Chercher un quiz" maxLength={100}
        value={texte} onChange={(e) => setTexte(e.target.value)} />
      <button type="submit" className="recherche-ok" aria-label="Lancer la recherche"><Icone nom="fleche" taille={16} /></button>
    </form>
  )
}

function PiedDePage() {
  const { utilisateur, deconnecter } = useSession()
  const naviguer = useNavigate()
  return (
    <footer className="pied">
      <div className="pied-colonnes">
        <div>
          <Logo sousTitre={false} />
          <p>Des quiz chronométrés sur la programmation, le web, les maths et la cybersécurité. Les invités jouent sans compte.</p>
        </div>
        <nav aria-label="Pied de page">
          <p className="pied-titre">Jouer</p>
          <Link to="/">Tous les quiz</Link>
          <Link to="/classement">Classements</Link>
        </nav>
        <nav aria-label="Compte">
          <p className="pied-titre">Mon compte</p>
          {utilisateur ? (
            <>
              <Link to="/profil">Mon profil et mes parties</Link>
              {['CREATEUR', 'ADMIN'].includes(utilisateur.role) && <Link to="/createur">Créer un quiz</Link>}
              <button type="button" className="bouton-lien-pied" onClick={() => { naviguer('/'); deconnecter() }}>Se déconnecter</button>
            </>
          ) : (
            <>
              <Link to="/inscription">Créer un compte</Link>
              <Link to="/connexion">Se connecter</Link>
            </>
          )}
        </nav>
      </div>
      <div className="pied-bas">
        <span>© 2026 Quiz. Projet LP-ISIR, EST Safi.</span>
        <span>Bonne réponse : 100 points, et jusqu’à 50 de bonus si vous êtes rapide.</span>
      </div>
    </footer>
  )
}
