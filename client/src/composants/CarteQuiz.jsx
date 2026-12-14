import { Link } from 'react-router'
import { BadgeNiveau } from './BadgeNiveau.jsx'
import { Icone } from './Icone.jsx'
import { formaterDuree, pluriel } from '../outils/format.js'

export function CarteQuiz({ quiz }) {
  return (
    <article className="carte carte-quiz">
      <div className="carte-quiz-haut">
        <span className="categorie">{quiz.categorie}</span>
        <BadgeNiveau niveau={quiz.niveau} />
      </div>
      <h3>
        {/* Toute la carte est cliquable grâce au lien étiré (voir .lien-etire dans le CSS) */}
        <Link to={`/quiz/${quiz.id}`} className="lien-etire" dir="auto">{quiz.titre}</Link>
      </h3>
      {quiz.description && <p className="description">{quiz.description}</p>}
      <div className="carte-quiz-bas">
        <p className="meta">
          {pluriel(quiz.nombreQuestions, 'question')} · <Icone nom="chrono" taille={14} /> {formaterDuree(quiz.dureeTotale)}<br />
          par {quiz.createur}
        </p>
        <span className="rond-fleche" aria-hidden="true"><Icone nom="fleche" taille={18} /></span>
      </div>
    </article>
  )
}
