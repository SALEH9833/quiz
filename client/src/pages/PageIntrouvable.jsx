import { Link } from 'react-router'

export function PageIntrouvable() {
  return (
    <section className="page">
      <h1>Page introuvable</h1>
      <p>Cette adresse ne correspond à aucune page.</p>
      <Link to="/">Retour aux quiz</Link>
    </section>
  )
}
