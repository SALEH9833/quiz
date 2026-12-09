import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { useSession } from '../session/useSession.js'
import { Chargement } from '../composants/Chargement.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { Buzzer } from '../composants/Decor.jsx'
import { Icone } from '../composants/Icone.jsx'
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
    <section className="preparation">
      <div className="preparation-texte">
        <p className="fil"><Link to={`/quiz/${quiz.id}`}>← {quiz.titre}</Link></p>
        <h1 className="titre-geant">Prêt ?</h1>
        <p className="introduction">Le chrono démarre dès que vous cliquez sur « Commencer ».</p>
        <Buzzer style={{ position: 'relative', display: 'block', marginTop: '2rem' }} />
      </div>

      <div className="plateau plateau-regles">
        <p className="plateau-categorie">Les règles du jeu</p>
        <ol className="regles-numerotees">
          <li><strong>{pluriel(quiz.nombreQuestions, 'question')}</strong>, {formaterDuree(quiz.tempsParQuestion)} pour chacune.</li>
          <li>Bonne réponse : <strong>100 points</strong>, plus un bonus jusqu’à <strong>50</strong> si vous êtes rapide.</li>
          <li>Plusieurs bonnes réponses ? Il faut <strong>toutes</strong> les trouver, sans erreur.</li>
          <li>Temps écoulé : la question compte <strong>0 point</strong>.</li>
        </ol>
        {!utilisateur && (
          <p className="alerte alerte-plateau">
            Vous jouez en invité : votre score n’entrera pas au classement.{' '}
            <Link to={`/connexion?retour=${encodeURIComponent(`/jouer/${id}`)}`}>Se connecter</Link>
          </p>
        )}
        <MessageErreur erreur={demarrage.erreur} />
        <button type="button" className="bouton bouton-pilule bouton-citron bouton-grand" onClick={commencer} disabled={demarrage.enCours}>
          {demarrage.enCours ? 'Démarrage…' : 'Commencer'} <Icone nom="fleche" taille={18} />
        </button>
      </div>
    </section>
  )
}
