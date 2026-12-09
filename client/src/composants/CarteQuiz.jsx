import { Link } from 'react-router'
import { BadgeNiveau } from './BadgeNiveau.jsx'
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
        <Link to={`/quiz/${quiz.id}`} className="lien-etire">{quiz.titre}</Link>
      </h3>
      {quiz.description && <p className="description">{quiz.description}</p>}
      <p className="meta">
        {pluriel(quiz.nombreQuestions, 'question')} · {formaterDuree(quiz.tempsParQuestion)} par question · par {quiz.createur}
      </p>
    </article>
  )
}
