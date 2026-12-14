import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { useSession } from '../session/useSession.js'
import { Chargement } from '../composants/Chargement.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { LienRetour } from '../composants/LienRetour.jsx'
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
        <LienRetour to={`/quiz/${quiz.id}`}>Fiche du quiz</LienRetour>
        <h1 className="titre-geant titre-moyen" dir="auto">{quiz.titre}</h1>
        <p className="introduction">Le chrono démarre quand vous cliquez sur « Commencer ».</p>
        <ul className="liste-icones">
          <li><span className="icone-tuile"><Icone nom="quiz" /></span>{pluriel(quiz.nombreQuestions, 'question')}</li>
          <li><span className="icone-tuile"><Icone nom="chrono" /></span>{formaterDuree(quiz.dureeTotale)} au maximum, chaque question a son chrono</li>
          <li><span className="icone-tuile"><Icone nom="trophee" /></span>jusqu’à {quiz.nombreQuestions * 150} points</li>
        </ul>
      </div>

      <div className="plateau plateau-regles">
        <p className="plateau-categorie">Règles</p>
        <ol className="regles-numerotees">
                    <li>Une bonne réponse vaut <strong>100 points</strong>, plus un bonus de rapidité jusqu’à <strong>50 points</strong>.</li>
          <li>Quand plusieurs réponses sont justes, il faut cocher <strong>toutes</strong> les bonnes et aucune fausse.</li>
          <li>Si le temps est écoulé, la question vaut <strong>0 point</strong>.</li>
        </ol>
        {!utilisateur && (
          <p className="alerte alerte-plateau">
            Sans compte, votre score n’apparaîtra pas au classement.{' '}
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
