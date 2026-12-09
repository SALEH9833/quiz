import { useParams } from 'react-router'
import { LienRetour } from '../../composants/LienRetour.jsx'
import { useApi } from '../../hooks/useApi.js'
import { BadgeStatut } from '../../composants/BadgeStatut.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { RapportQuiz } from './RapportQuiz.jsx'

// Le rapport d'un quiz, ouvert depuis « Mes quiz »
export function Statistiques() {
  const { id } = useParams()
  const quiz = useApi(`/createur/quiz/${id}`)
  return (
    <>
      <LienRetour to="/createur">Mes quiz</LienRetour>
      <EnTetePage titre={quiz.donnees?.titre ?? 'Rapport'} surTitre="Rapport du quiz">
        {quiz.donnees && <BadgeStatut statut={quiz.donnees.statut} />}
      </EnTetePage>
      <RapportQuiz quizId={id} titreQuiz={quiz.donnees?.titre ?? 'quiz'} />
    </>
  )
}
