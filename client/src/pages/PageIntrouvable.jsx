import { Link } from 'react-router'
import { Icone } from '../composants/Icone.jsx'

export function PageIntrouvable() {
  return (
    <section className="page-vide">
      <span className="icone-tuile icone-tuile-grande"><Icone nom="alerte" taille={32} /></span>
      <p className="code-erreur">Erreur 404</p>
      <h1>Page introuvable</h1>
      <p className="introduction">Cette adresse ne correspond à aucune page du site.</p>
      <Link to="/" className="bouton bouton-pilule">Voir les quiz</Link>
    </section>
  )
}
