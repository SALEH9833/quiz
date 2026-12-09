import { Link, useNavigate } from 'react-router'
import { api } from '../../api.js'
import { FormulaireQuiz } from './FormulaireQuiz.jsx'

export function NouveauQuiz() {
  const naviguer = useNavigate()
  async function creer(champs) {
    const quiz = await api.post('/createur/quiz', champs)
    naviguer(`/createur/quiz/${quiz.id}`, { replace: true })   // on enchaîne sur l'ajout des questions
  }
  return (
    <section className="page">
      <p className="fil"><Link to="/createur">← Mes quiz</Link></p>
      <h1>Nouveau quiz</h1>
      <p className="introduction">Commencez par les informations générales ; vous ajouterez les questions ensuite.</p>
      <FormulaireQuiz enregistrer={creer} libelle="Créer et ajouter des questions" />
    </section>
  )
}
