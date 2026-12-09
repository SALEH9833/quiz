import { Link, useParams } from 'react-router'
import { useApi } from '../hooks/useApi.js'
import { Chargement } from '../composants/Chargement.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { Confettis } from '../composants/Decor.jsx'
import { Icone } from '../composants/Icone.jsx'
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
    <section className="page-resultat">
      <div className="plateau plateau-bilan">
        <Confettis style={{ top: '-30px', right: '60px' }} />
        <p className="plateau-categorie">Défi lancé par {p.joueur}</p>
        <p className="bilan-message">{p.joueur} a fait</p>
        <p className="bilan-score">{p.score}<small> points</small></p>
        <p className="bilan-detail">au quiz « {p.quiz} » · {p.bonnesReponses} / {p.nombreQuestions} bonnes réponses · {formaterDuree(p.dureeSecondes)}</p>
        <div className="plateau-actions">
          <Link to={`/quiz/${p.quizId}`} className="bouton bouton-pilule bouton-citron bouton-grand">À votre tour ! <Icone nom="fleche" taille={18} /></Link>
        </div>
      </div>
    </section>
  )
}
