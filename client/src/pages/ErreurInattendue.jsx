import { Link, useRouteError } from 'react-router'
import { BulleQuestion } from '../composants/Decor.jsx'

// Filet de sécurité : si un composant plante, on affiche ceci au lieu d'une page blanche
export function ErreurInattendue() {
  const erreur = useRouteError()
  console.error(erreur)
  return (
    <section className="page-vide">
      <BulleQuestion texte="!" couleur="var(--brique)" style={{ position: 'static', transform: 'rotate(6deg)' }} />
      <h1>Oups, quelque chose s’est mal passé</h1>
      <p className="introduction">Rechargez la page. Si le problème continue, revenez à l’accueil.</p>
      <Link to="/" reloadDocument className="bouton bouton-pilule">Retour aux quiz</Link>
    </section>
  )
}
