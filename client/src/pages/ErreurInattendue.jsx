import { Link, useRouteError } from 'react-router'

// Filet de sécurité : si un composant plante, on affiche ceci au lieu d'une page blanche
export function ErreurInattendue() {
  const erreur = useRouteError()
  console.error(erreur)
  return (
    <section className="page">
      <h1>Oups, quelque chose s’est mal passé</h1>
      <p>Rechargez la page. Si le problème continue, revenez à l’accueil.</p>
      <Link to="/" reloadDocument>Retour aux quiz</Link>
    </section>
  )
}
