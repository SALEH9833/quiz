import { useNavigate } from 'react-router'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { LienRetour } from '../../composants/LienRetour.jsx'
import { api } from '../../api.js'
import { FormulaireQuiz } from './FormulaireQuiz.jsx'

export function NouveauQuiz() {
  const naviguer = useNavigate()
  async function creer(champs) {
    const quiz = await api.post('/createur/quiz', champs)
    naviguer(`/createur/quiz/${quiz.id}`, { replace: true })   // on enchaîne sur l'ajout des questions
  }
  return (
    <section>
      <LienRetour to="/createur">Mes quiz</LienRetour>
      <EnTetePage titre="Nouveau quiz" resume="D’abord les informations générales, ensuite les questions." />
      <FormulaireQuiz enregistrer={creer} libelle="Créer et ajouter des questions" />
    </section>
  )
}
