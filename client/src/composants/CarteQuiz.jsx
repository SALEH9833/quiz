import { Link } from 'react-router'
import { Apparition } from './Apparition.jsx'
import { BadgeNiveau } from './BadgeNiveau.jsx'
import { Icone } from './Icone.jsx'
import { formaterDuree, pluriel } from '../outils/format.js'
import { t } from '../outils/langue.js'
import { nomCategorie } from '../outils/categories.js'

// rang : la place dans la grille, pour faire apparaître les cartes l'une après l'autre
// sansProf : sur la page du professeur, inutile de répéter son nom
export function CarteQuiz({ quiz, rang = 0, sansProf = false }) {
  return (
    <Apparition as="article" className="carte carte-quiz carte-dyn" delai={Math.min(rang, 8) * 60}>
      <div className="carte-quiz-haut">
        <span className="categorie">{nomCategorie(quiz.categorie)}</span>
        <BadgeNiveau niveau={quiz.niveau} />
      </div>
      <h3>
        {/* Toute la carte est cliquable grâce au lien étiré (voir .lien-etire dans le CSS) */}
        <Link to={`/quiz/${quiz.id}`} className="lien-etire" dir="auto">{quiz.titre}</Link>
      </h3>
      {quiz.description && <p className="description">{quiz.description}</p>}
      <div className="carte-quiz-bas">
        <p className="meta">
          {pluriel(quiz.nombreQuestions, 'question')} · <Icone nom="chrono" taille={14} /> {formaterDuree(quiz.dureeTotale)}
          {!sansProf && <><br />{t('par')}{' '}<Link to={`/prof/${quiz.createur}`} className="lien-prof">{quiz.createur}</Link></>}
        </p>
        <span className="rond-fleche" aria-hidden="true"><Icone nom="fleche" taille={18} /></span>
      </div>
    </Apparition>
  )
}
