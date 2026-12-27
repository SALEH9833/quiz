import { useNavigate, useSearchParams } from 'react-router'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { LienRetour } from '../../composants/LienRetour.jsx'
import { api } from '../../api.js'
import { FormulaireQuiz } from './FormulaireQuiz.jsx'
import { t } from '../../outils/langue.js'

export function NouveauQuiz() {
  const naviguer = useNavigate()
  const examen = useSearchParams()[0].get('mode') === 'EXAMEN'
  async function creer(champs) {
    const quiz = await api.post('/createur/quiz', champs)
    naviguer(`/createur/quiz/${quiz.id}`, { replace: true })   // on enchaîne sur l'ajout des questions
  }
  return (
    <section>
      <LienRetour to={examen ? '/createur/examens' : '/createur'}>{examen ? t('Examens') : t('Mes quiz')}</LienRetour>
      <EnTetePage titre={examen ? t('Nouvel examen') : t('Nouveau quiz')} resume={t('D’abord les informations générales, ensuite les questions.')} />
      <FormulaireQuiz key={examen ? 'examen' : 'quiz'} quiz={examen ? { mode: 'EXAMEN' } : undefined} enregistrer={creer} libelle={t('Créer et ajouter des questions')} />
    </section>
  )
}
