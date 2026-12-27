import { Link } from 'react-router'
import { useApi } from '../hooks/useApi.js'
import { CarteProf } from '../pages/Professeurs.jsx'
import { suivreSouris } from '../outils/souris.js'
import { t } from '../outils/langue.js'

// Accueil : quelques professeurs à découvrir (ceux qui enseignent ce qu'on joue d'abord)
export function ProfsRecommandes() {
  const { donnees } = useApi('/profs/recommandes')
  if (!donnees?.length) return null
  return (
    <section className="feuille" id="professeurs" aria-labelledby="titre-profs-recommandes">
      <div className="feuille-entete">
        <h2 className="feuille-titre" id="titre-profs-recommandes">{t('Professeurs recommandés')}</h2>
        <Link to="/cours?vue=profs" className="feuille-compte lien-tous">{t('Tous les professeurs')}</Link>
      </div>
      <div className="grille-profs" onPointerMove={suivreSouris}>
        {donnees.map((p) => <CarteProf key={p.pseudo} prof={p} />)}
      </div>
    </section>
  )
}
