import { Link } from 'react-router'
import { Apparition } from './Apparition.jsx'
import { BadgeNiveau } from './BadgeNiveau.jsx'
import { Icone } from './Icone.jsx'
import { pluriel } from '../outils/format.js'
import { t } from '../outils/langue.js'
import { nomCategorie } from '../outils/categories.js'

// Un cours dans une liste : son image, son module, son titre, son professeur
export function CarteCours({ cours, rang = 0, sansProf = false }) {
  return (
    <Apparition as="article" className="carte carte-cours carte-dyn" delai={Math.min(rang, 8) * 60}>
      {cours.image && <img src={cours.image} alt="" loading="lazy" className="carte-cours-image" />}
      <div className="carte-quiz-haut">
        <span className="categorie" dir="auto">{cours.domaine ? `${nomCategorie(cours.domaine)} · ${cours.module}` : cours.module}</span>
        <BadgeNiveau niveau={cours.niveau} />
      </div>
      <h3><Link to={`/cours/${cours.id}`} className="lien-etire" dir="auto">{cours.titre}</Link></h3>
      {cours.resume && <p className="description" dir="auto">{cours.resume}</p>}
      <p className="meta">
        <Icone nom="guide" taille={14} /> {cours.nombreChapitres > 0 ? pluriel(cours.nombreChapitres, 'chapitre') : t('Cours')}{cours.nombreQuiz > 0 && <> · {pluriel(cours.nombreQuiz, 'quiz', 'quiz')}{' '}{t('pour s’entraîner')}</>}
        {!sansProf && <><br />{t('par')}{' '}<Link to={`/prof/${cours.professeur}`} className="lien-prof">{cours.professeur}</Link></>}
      </p>
    </Apparition>
  )
}
