import { Link } from 'react-router'

// Le logo : un carré marron arrondi, un « Q » et une coche citron
export function MarqueLogo({ taille = 36 }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 40 40" aria-hidden="true" className="marque">
      <rect width="40" height="40" rx="11" fill="var(--accent)" />
      <circle cx="19" cy="19" r="9" fill="none" stroke="var(--accent-texte)" strokeWidth="4" />
      <path d="M22 22.5 29 30" stroke="var(--citron)" strokeWidth="4.5" strokeLinecap="round" />
    </svg>
  )
}

export function Logo({ sousTitre = true }) {
  return (
    <Link to="/" className="logo" aria-label="Quiz, accueil">
      <MarqueLogo />
      <span className="logo-nom">Quiz</span>
      {sousTitre && <span className="logo-sous-titre">Quiz chronométrés<br />pour apprendre en jouant</span>}
    </Link>
  )
}
