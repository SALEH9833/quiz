import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useNavigation, useNavigationType } from 'react-router'
import { accueilEspace, estEleve, estEquipe } from '../outils/espace.js'
import { useSession } from '../session/useSession.js'
import { Avatar } from './Avatar.jsx'
import { Icone } from './Icone.jsx'
import { Logo } from './Logo.jsx'
import { LiensReseaux } from './Reseaux.jsx'
import { BoutonWhatsApp } from './BoutonWhatsApp.jsx'
import { chargerAnnonces } from '../outils/annonces.js'

// Le gabarit des pages publiques (joueurs et invités) : en-tête, contenu, pied de page
export function MiseEnPage() {
  // Pendant qu'une page lazy se télécharge, une fine barre s'anime en haut de l'écran
  const enCours = useNavigation().state === 'loading'
  // Annonces (si configurées) : le script n'est chargé que sur les pages publiques
  useEffect(() => { chargerAnnonces() }, [])
  // Nouvelle page : on repart du haut (sur téléphone, on ne reste pas en bas, là où on a cliqué).
  // Avec une ancre (/#les-quiz, /a-propos#contact) : on part du haut, puis on descend jusqu'à elle.
  // Retour arrière du navigateur : le navigateur remet lui-même la position.
  const { pathname, hash, key } = useLocation()
  const pageAvant = useRef(pathname)
  const type = useNavigationType()
  useEffect(() => {
    const nouvellePage = pageAvant.current !== pathname
    pageAvant.current = pathname
    if (type === 'POP') return
    if (nouvellePage) window.scrollTo({ top: 0, behavior: 'instant' })
    if (!hash) return
    const viser = () => document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    const t = setTimeout(viser, nouvellePage ? 120 : 0)
    return () => clearTimeout(t)
  }, [pathname, hash, key, type])

  return (
    <div className="application">
      {enCours && <div className="barre-chargement" role="progressbar" aria-label="Chargement de la page" />}
      <EnTete />
      <BarreSections />
      <main className="contenu">
        <Outlet />
      </main>
      <PiedDePage />
      <BoutonWhatsApp />
      <BarreOnglets />
    </div>
  )
}

// Le menu : Accueil, Cours, Les quiz côte à côte, puis les autres parties de l'accueil (ancres) et les autres pages
const LIENS = [
  { vers: '/', libelle: 'Accueil', icone: 'accueil', fin: true },
  { vers: '/cours', libelle: 'Cours', icone: 'guide' },
  { vers: '/#les-quiz', libelle: 'Les quiz', icone: 'quiz' },
  { vers: '/annonces', libelle: 'Annonces', icone: 'annonce' },
  { vers: '/#fonctionnalites', libelle: 'Fonctionnalités', icone: 'etoile' },
  { vers: '/#comment-ca-marche', libelle: 'Comment ça marche', icone: 'aide' },
  { vers: '/#avis', libelle: 'Avis', icone: 'note' },
  { vers: '/classement', libelle: 'Classements', icone: 'trophee' },
  { vers: '/a-propos', libelle: 'À propos', icone: 'utilisateur' },
]

// « Accueil » cliqué alors qu'on est déjà sur l'accueil (en bas de la page) : on remonte tout en haut
function remonterSiAccueil() {
  if (window.location.pathname === '/') window.scrollTo({ top: 0, behavior: 'smooth' })
}

// Un lien vers une ancre (/#les-quiz) : « en cours » quand sa partie de l'accueil est à l'écran
function LienNav({ lien, section, children }) {
  if (!lien.vers.includes('#')) {
    // Accueil : en cours seulement en haut de l'accueil (pas quand une de ses parties est à l'écran)
    return (
      <NavLink to={lien.vers} end={lien.fin} onClick={lien.vers === '/' ? remonterSiAccueil : undefined}
        className={({ isActive }) => (isActive && !(lien.fin && section) ? 'active' : '')}>{children}</NavLink>
    )
  }
  const cible = lien.vers.split('#')[1]
  return <Link to={lien.vers} className={section === cible ? 'active' : ''} aria-current={section === cible ? 'location' : undefined}>{children}</Link>
}

const SECTIONS = LIENS.filter((l) => l.vers.startsWith('/#')).map((l) => l.vers.slice(2))

// Sur l'accueil : la partie actuellement à l'écran (pour l'allumer dans le menu)
function useSectionVisible() {
  const { pathname } = useLocation()
  const [section, setSection] = useState(null)
  useEffect(() => {
    if (pathname !== '/' || !('IntersectionObserver' in window)) return
    const visibles = new Map()
    // Aucune partie à l'écran : en haut de la page, c'est « Accueil » ; plus bas (après les parties, par
    // exemple la présentation de l'auteur), rien n'est allumé ('ailleurs' ne correspond à aucun lien)
    const calculer = () => {
      const trouvee = SECTIONS.find((id) => visibles.get(id))
      if (trouvee) { setSection(trouvee); return }
      const premiere = document.getElementById(SECTIONS[0])
      const passee = premiere && premiere.getBoundingClientRect().top < window.innerHeight * 0.35
      setSection(passee ? 'ailleurs' : null)
    }
    const obs = new IntersectionObserver((entrees) => {
      for (const e of entrees) visibles.set(e.target.id, e.isIntersecting)
      calculer()
    }, { rootMargin: '-35% 0px -55% 0px' })
    window.addEventListener('scroll', calculer, { passive: true })
    // Les parties arrivent avec les données : on les cherche un peu plus tard aussi
    const brancher = () => SECTIONS.forEach((id) => { const el = document.getElementById(id); if (el) obs.observe(el) })
    brancher()
    const t = setTimeout(brancher, 800)
    return () => { clearTimeout(t); obs.disconnect(); window.removeEventListener('scroll', calculer) }
  }, [pathname])
  return pathname === '/' ? section : null
}

// La barre du menu, sous l'en-tête : elle reste en haut de l'écran quand on descend
function BarreSections() {
  const section = useSectionVisible()
  return (
    <div className="barre-sections">
      <nav className="navigation" aria-label="Navigation principale">
        {/* « À propos » reste dans le pied de page et le menu du téléphone */}
        {LIENS.filter((l) => l.vers !== '/a-propos').map((l) => (
          <LienNav key={l.vers} lien={l} section={section}><Icone nom={l.icone} taille={16} /> {l.libelle}</LienNav>
        ))}
        <NavLink to="/rejoindre" className="lien-rejoindre" title="Rejoindre une session"><Icone nom="direct" taille={16} /> Rejoindre</NavLink>
      </nav>
    </div>
  )
}

function EnTete() {
  const { utilisateur } = useSession()
  const [menu, setMenu] = useState(false)

  // On change de page (lien du menu, barre du bas, retour arrière…) : le menu se referme tout seul
  const { key: page } = useLocation()
  const [pageDuMenu, setPageDuMenu] = useState(page)
  if (page !== pageDuMenu) { setPageDuMenu(page); if (menu) setMenu(false) }

  // Menu latéral ouvert (téléphone) : Échap le ferme, et la page derrière ne défile plus
  useEffect(() => {
    if (!menu) return
    const fermer = (e) => { if (e.key === 'Escape') setMenu(false) }
    document.addEventListener('keydown', fermer)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', fermer); document.body.style.overflow = '' }
  }, [menu])

  return (
    <header className="entete">
      <button type="button" className="bouton-menu bouton-burger" aria-label="Ouvrir le menu" aria-expanded={menu} aria-controls="menu-lateral" onClick={() => setMenu(true)}>
        <Icone nom="menu" />
      </button>
      <Logo />
      <RechercheRapide />
      <MenuLateral ouvert={menu} fermer={() => setMenu(false)} utilisateur={utilisateur} />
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
            <Link to="/connexion" className="bouton-connexion">
              <span className="bouton-connexion-icone" aria-hidden="true"><Icone nom="utilisateur" taille={18} /></span>
              <span>Se connecter</span>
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

// Téléphone : le menu glisse depuis la gauche ; un appui à côté (sur le voile sombre) le referme, comme la croix
function MenuLateral({ ouvert, fermer, utilisateur }) {
  return (
    <>
      <div className={`voile-menu${ouvert ? ' ouvert' : ''}`} onClick={fermer} aria-hidden="true" />
      <aside id="menu-lateral" className={`menu-lateral${ouvert ? ' ouvert' : ''}`} aria-label="Menu" aria-hidden={!ouvert} inert={!ouvert}>
        <div className="menu-lateral-haut">
          <Logo />
          <button type="button" className="bouton-menu" aria-label="Fermer le menu" onClick={fermer}><Icone nom="faux" /></button>
        </div>
        <nav onClick={(e) => { if (e.target.closest('a')) fermer() }}>
          {LIENS.map((l) => (
            <LienNav key={l.vers} lien={l}><Icone nom={l.icone} taille={20} /> {l.libelle}</LienNav>
          ))}
          <NavLink to="/rejoindre" className="menu-rejoindre"><Icone nom="direct" taille={20} /> Rejoindre une session</NavLink>
          <hr />
          {utilisateur ? (
            <Link to={estEquipe(utilisateur) ? accueilEspace(utilisateur) : '/profil'}><Icone nom="compte" taille={20} /> Mon espace</Link>
          ) : (
            <>
              <Link to="/connexion"><Icone nom="utilisateur" taille={20} /> Se connecter</Link>
              <Link to="/inscription"><Icone nom="plus" taille={20} /> Créer un compte</Link>
              <Link to="/devenir-professeur"><Icone nom="examen" taille={20} /> Compte professeur</Link>
            </>
          )}
          <Link to="/a-propos#contact"><Icone nom="courriel" taille={20} /> Contact</Link>
        </nav>
        <div className="menu-lateral-bas">
          <LiensReseaux />
        </div>
      </aside>
    </>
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
          <Link to="/cours">Cours</Link>
          <Link to="/">Tous les quiz</Link>
          <Link to="/classement">Classements</Link>
          <Link to="/rejoindre">Rejoindre une session</Link>
        </nav>
        <nav aria-label="Le site">
          <p className="pied-titre">Le site</p>
          <Link to="/a-propos">À propos</Link>
          <Link to="/a-propos#contact">Contact</Link>
          <Link to="/surveillance-des-examens">Surveillance des examens</Link>
          <Link to="/confidentialite">Confidentialité</Link>
          <Link to="/conditions">Conditions d’utilisation</Link>
        </nav>
        <nav aria-label="Compte">
          <p className="pied-titre">Mon compte</p>
          {utilisateur ? (
            <>
              <Link to={estEquipe(utilisateur) ? accueilEspace(utilisateur) : '/profil'}>Mon espace</Link>
              {!estEquipe(utilisateur) && !estEleve(utilisateur) && <Link to="/devenir-professeur">Compte professeur</Link>}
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

// Téléphone et tablette : une barre d'onglets en bas de l'écran, comme une application.
// Cachée pendant une partie (on garde tout l'écran pour répondre). Aussi dans l'espace du joueur et de l'élève.
export function BarreOnglets() {
  const { utilisateur } = useSession()
  const { pathname, hash } = useLocation()
  const section = useSectionVisible()
  if (/^\/partie\/[^/]+$/.test(pathname)) return null
  const surAccueil = pathname === '/'
  const quizActif = surAccueil && (hash === '#les-quiz' || section === 'les-quiz')
  const espace = !utilisateur ? '/connexion' : estEquipe(utilisateur) ? accueilEspace(utilisateur) : '/profil'
  const classe = (actif) => `onglet${actif ? ' actif' : ''}`
  return (
    <nav className="barre-onglets" aria-label="Navigation rapide">
      <Link to="/" onClick={remonterSiAccueil} className={classe(surAccueil && !quizActif && !section)} aria-current={surAccueil && !section ? 'page' : undefined}>
        <Icone nom="accueil" taille={22} /><span>Accueil</span>
      </Link>
      <NavLink to="/cours" className={({ isActive }) => classe(isActive || pathname.startsWith('/prof/'))}><Icone nom="guide" taille={22} /><span>Cours</span></NavLink>
      <NavLink to="/rejoindre" className="onglet onglet-central" aria-label="Rejoindre une session">
        <span className="onglet-rond"><Icone nom="direct" taille={24} /></span><span>Rejoindre</span>
      </NavLink>
      <Link to="/#les-quiz" className={classe(quizActif)}><Icone nom="quiz" taille={22} /><span>Quiz</span></Link>
      <Link to={espace} className={classe(pathname.startsWith('/profil') || pathname === '/connexion')}>
        <Icone nom={utilisateur ? 'compte' : 'utilisateur'} taille={22} /><span>{utilisateur ? 'Mon espace' : 'Connexion'}</span>
      </Link>
    </nav>
  )
}
