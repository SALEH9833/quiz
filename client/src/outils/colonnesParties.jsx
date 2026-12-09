import { BarreReussite } from '../composants/BarreReussite.jsx'
import { formaterDateCourte, formaterDuree } from './format.js'

// Les colonnes communes aux rapports et aux scores : joueur, score, réussite, durée, date
export function colonnesParties() {
  return [
    {
      cle: 'joueur', titre: 'Joueur',
      rendu: (p) => <span className={p.invite ? 'joueur-invite' : 'joueur'}>{p.joueur}</span>,
    },
    { cle: 'score', titre: 'Score', nombre: true, rendu: (p) => <strong>{p.score}</strong> },
    {
      cle: 'reussite', titre: 'Réussite', nombre: true,
      valeur: (p) => (p.nombreQuestions ? p.bonnesReponses / p.nombreQuestions : 0),
      rendu: (p) => <BarreReussite bonnes={p.bonnesReponses} total={p.nombreQuestions} />,
    },
    { cle: 'dureeSecondes', titre: 'Durée', nombre: true, rendu: (p) => formaterDuree(p.dureeSecondes) },
    {
      cle: 'termineeLe', titre: 'Date', nombre: true,
      valeur: (p) => new Date(p.termineeLe).getTime(), rendu: (p) => formaterDateCourte(p.termineeLe),
    },
  ]
}
