import { Link } from 'react-router'
import { Icone } from './Icone.jsx'

// Le seul modèle de lien « retour » du site : une flèche dans un rond, puis le nom de la page
export function LienRetour({ to, children }) {
  return (
    <Link to={to} className="lien-retour">
      <span className="lien-retour-icone"><Icone nom="retour" taille={16} /></span>
      {children}
    </Link>
  )
}
