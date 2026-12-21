import { Link, useNavigate } from 'react-router'
import { Icone } from './Icone.jsx'
import { nomDePage, pagePrecedente, retourPossible } from '../outils/historique.js'

// Le seul modèle de lien « retour » du site : une flèche dans un rond, puis le nom de la page.
// Il ramène à la page d'où l'on vient (avec ses filtres et au même endroit), comme le bouton retour
// du téléphone. Sans page précédente (lien ouvert directement), ou avec fixe, il va vers « to ».
export function LienRetour({ to, children, fixe = false }) {
  const naviguer = useNavigate()
  const precedente = fixe ? null : pagePrecedente()
  if (!retourPossible(precedente)) {
    return (
      <Link to={to} className="lien-retour">
        <span className="lien-retour-icone"><Icone nom="retour" taille={16} /></span>
        {children}
      </Link>
    )
  }
  const memePage = precedente.split(/[?#]/)[0] === to.split(/[?#]/)[0]
  return (
    <Link to={precedente} className="lien-retour" onClick={(e) => { e.preventDefault(); naviguer(-1) }}>
      <span className="lien-retour-icone"><Icone nom="retour" taille={16} /></span>
      {memePage ? children : nomDePage(precedente)}
    </Link>
  )
}
