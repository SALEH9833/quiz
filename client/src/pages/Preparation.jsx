import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { useSession } from '../session/useSession.js'
import { Chargement } from '../composants/Chargement.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { formaterDuree, pluriel } from '../outils/format.js'

// L'écran « Prêt ? » : la partie (et le chrono) ne démarre qu'au clic sur « Commencer »
export function Preparation() {
  const { id } = useParams()
  const naviguer = useNavigate()
  const { utilisateur } = useSession()
  const fiche = useApi(`/quiz/${id}`)
  const [demarrage, setDemarrage] = useState({ enCours: false, erreur: null })

  async function commencer() {
    setDemarrage({ enCours: true, erreur: null })
    try {
      const { partieId } = await api.post('/parties', { quizId: id })
      naviguer(`/partie/${partieId}`, { replace: true }) // « Retour » ne revient pas sur cet écran
    } catch (erreur) {
      setDemarrage({ enCours: false, erreur })
    }
  }

  if (fiche.chargement) return <Chargement />
  if (fiche.erreur) {
    return (
      <section className="page">
        <MessageErreur erreur={fiche.erreur} reessayer={fiche.recharger} />
        <Link to="/">Voir les quiz</Link>
      </section>
    )
  }

  const quiz = fiche.donnees
  return (
    <section className="page preparation">
      <p className="fil"><Link to={`/quiz/${quiz.id}`}>← {quiz.titre}</Link></p>
      <h1>Prêt ?</h1>
      <ul className="regles">
        <li>{pluriel(quiz.nombreQuestions, 'question')}, <strong>{formaterDuree(quiz.tempsParQuestion)}</strong> pour chacune.</li>
        <li>Bonne réponse : <strong>100 points</strong>, plus un bonus jusqu’à <strong>50 points</strong> si vous êtes rapide.</li>
        <li>Questions à choix multiples : il faut <strong>toutes</strong> les bonnes réponses, et aucune mauvaise.</li>
        <li>Temps écoulé : la question compte 0 point.</li>
      </ul>
      {!utilisateur && (
        <p className="alerte alerte-info">
          Vous jouez en invité : votre score n’entrera pas au classement.{' '}
          <Link to={`/connexion?retour=${encodeURIComponent(`/jouer/${id}`)}`}>Se connecter</Link>
        </p>
      )}
      <MessageErreur erreur={demarrage.erreur} />
      <button type="button" className="bouton bouton-grand" onClick={commencer} disabled={demarrage.enCours}>
        {demarrage.enCours ? 'Démarrage…' : 'Commencer'}
      </button>
    </section>
  )
}
