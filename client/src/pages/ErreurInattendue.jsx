import { Link, useRouteError } from 'react-router'
import { Icone } from '../composants/Icone.jsx'

// Filet de sécurité : si un composant plante, on affiche ceci au lieu d'une page blanche
export function ErreurInattendue() {
  const erreur = useRouteError()
  console.error(erreur)
  return (
    <section className="page-vide">
      <span className="icone-tuile icone-tuile-grande icone-tuile-erreur"><Icone nom="alerte" taille={32} /></span>
      <h1>Une erreur est survenue</h1>
      <p className="introduction">Rechargez la page. Si le problème continue, revenez à l’accueil.</p>
      <Link to="/" reloadDocument className="bouton bouton-pilule">Retour à l’accueil</Link>
    </section>
  )
}
