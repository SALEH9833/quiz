import { Link } from 'react-router'

// Place réservée pour les pages des prochaines PR : la navigation fonctionne déjà
export function BientotDisponible({ titre }) {
  return (
    <section className="page">
      <h1>{titre}</h1>
      <p>Cette page arrive bientôt.</p>
      <Link to="/">Retour aux quiz</Link>
    </section>
  )
}
