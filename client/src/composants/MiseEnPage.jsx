import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate, useNavigation } from 'react-router'
import { accueilEspace, estEquipe } from '../outils/espace.js'
import { useSession } from '../session/useSession.js'
import { Avatar } from './Avatar.jsx'
import { Icone } from './Icone.jsx'
import { Logo } from './Logo.jsx'
import { LiensReseaux } from './Reseaux.jsx'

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

  return (
    <header className="entete">
      <Logo />
      <RechercheRapide />
      <nav className="navigation" aria-label="Navigation principale">
        <NavLink to="/" end>Les quiz</NavLink>
        <NavLink to="/classement">Classements</NavLink>
        <NavLink to="/rejoindre" className="lien-rejoindre"><Icone nom="direct" taille={16} /> Rejoindre</NavLink>
      </nav>
      <div className="compte">
        {utilisateur === undefined ? null : estEquipe(utilisateur) ? (
          // L'équipe visite le site depuis son espace : un bouton pour y revenir
          <Link to={accueilEspace(utilisateur)} className="bouton bouton-pilule bouton-citron">
            <Icone nom="retour" taille={16} /> Retour à mon espace
          </Link>
        ) : utilisateur ? (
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
          <Logo />
          <p>Quiz de programmation, web, mathématiques et cybersécurité, à jouer seul ou en classe.</p>
          <LiensReseaux />
        </div>
        <nav aria-label="Pied de page">
          <p className="pied-titre">Jouer</p>
          <Link to="/">Tous les quiz</Link>
          <Link to="/classement">Classements</Link>
          <Link to="/rejoindre">Rejoindre une session</Link>
        </nav>
        <nav aria-label="Le site">
          <p className="pied-titre">Le site</p>
          <Link to="/a-propos">À propos</Link>
          <Link to="/a-propos#contact">Contact</Link>
          <Link to="/confidentialite">Confidentialité</Link>
          <Link to="/conditions">Conditions d’utilisation</Link>
        </nav>
        <nav aria-label="Compte">
          <p className="pied-titre">Mon compte</p>
          {utilisateur ? (
            <>
              <Link to={estEquipe(utilisateur) ? accueilEspace(utilisateur) : '/profil'}>Mon espace</Link>
              {!estEquipe(utilisateur) && <Link to="/devenir-professeur">Compte professeur</Link>}
              <button type="button" className="bouton-lien-pied" onClick={() => { naviguer('/'); deconnecter() }}>Se déconnecter</button>
            </>
          ) : (
            <>
              <Link to="/inscription">Créer un compte</Link>
              <Link to="/connexion">Se connecter</Link>
              <Link to="/devenir-professeur">Compte professeur</Link>
            </>
          )}
        </nav>
      </div>
      <div className="pied-bas">
        <span>© 2026 Quiz · Développé par <strong>YümmaDev</strong></span>
      </div>
    </footer>
  )
}
