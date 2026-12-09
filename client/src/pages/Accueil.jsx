import { Link } from 'react-router'
import { useApi } from '../hooks/useApi.js'
import { Chargement } from '../composants/Chargement.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'

// Page provisoire : le vrai catalogue arrive dans la PR suivante.
// Elle prouve que la chaîne complète fonctionne : React → proxy Vite → Express → PostgreSQL.
export function Accueil() {
  const { donnees: categories, erreur, chargement, recharger } = useApi('/categories')

  return (
    <section className="page">
      <h1>Apprendre en jouant</h1>
      <p className="introduction">
        Des quiz chronométrés sur la programmation, le web, les maths et la cybersécurité.
      </p>

      <h2>Catégories</h2>
      {chargement && <Chargement />}
      <MessageErreur erreur={erreur} reessayer={recharger} />
      {categories && (
        <ul className="pastilles">
          {categories.map((c) => (
            <li key={c.id}>
              <Link to={`/?categorie=${c.id}`} className="pastille">{c.nom}</Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
