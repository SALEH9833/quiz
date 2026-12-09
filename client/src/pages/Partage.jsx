import { Link, useParams } from 'react-router'
import { useApi } from '../hooks/useApi.js'
import { Chargement } from '../composants/Chargement.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { formaterDuree } from '../outils/format.js'

// La page publique d'un score partagé (BF-P07) : jamais d'e-mail, seulement le pseudo (RG-15)
export function Partage() {
  const { jeton } = useParams()
  const { donnees: p, erreur, chargement, recharger } = useApi(`/partages/${jeton}`)

  if (chargement) return <Chargement />
  if (erreur?.statut === 404) {
    return (
      <section className="page">
        <h1>Partage introuvable</h1>
        <p>Ce lien n’existe pas ou plus.</p>
        <Link to="/">Voir les quiz</Link>
      </section>
    )
  }
  if (erreur) return <MessageErreur erreur={erreur} reessayer={recharger} />

  return (
    <section className="page">
      <div className="carte bilan">
        <p className="bilan-defi">{p.joueur} a obtenu</p>
        <p className="bilan-score">{p.score} <span>points</span></p>
        <p>au quiz <strong>« {p.quiz} »</strong></p>
        <p>{p.bonnesReponses} / {p.nombreQuestions} bonnes réponses · {formaterDuree(p.dureeSecondes)}</p>
        <div className="actions">
          <Link to={`/quiz/${p.quizId}`} className="bouton bouton-grand">À votre tour !</Link>
        </div>
      </div>
    </section>
  )
}
