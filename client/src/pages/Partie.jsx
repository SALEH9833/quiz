import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { useApi } from '../hooks/useApi.js'
import { Chargement } from '../composants/Chargement.jsx'
import { JeuQuestions } from '../composants/JeuQuestions.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { t } from '../outils/langue.js'

// BF-P04, BF-P05. On recharge toujours l'état depuis le serveur :
// actualiser la page reprend la question en cours SANS relancer le chrono.
export function Partie() {
  const { id } = useParams()
  const naviguer = useNavigate()
  const etat = useApi(`/parties/${id}`)

  if (etat.chargement) return <Chargement texte={t('Chargement de la partie…')} />
  if (etat.erreur?.statut === 404 || etat.erreur?.statut === 400) {
    return (
      <section className="page">
        <h1>{t('Partie introuvable')}</h1>
        <p>{t('Cette partie n’existe pas, ou elle a été lancée depuis un autre navigateur.')}</p>
        <Link to="/">{t('Voir les quiz')}</Link>
      </section>
    )
  }
  if (etat.erreur) return <MessageErreur erreur={etat.erreur} reessayer={etat.recharger} />
  if (etat.donnees.terminee) return <Navigate to={`/partie/${id}/resultat`} replace />

  // key : si le serveur renvoie un autre état (après « recharger »), on repart d'un jeu neuf
  return (
    <>
    {etat.donnees.essai && <BandeauEssai quizId={etat.donnees.quiz?.id} />}
    <JeuQuestions key={etat.donnees.question.id} partieId={id} depart={etat.donnees} resynchroniser={etat.recharger}
      surFin={() => naviguer(`/partie/${id}/resultat`, { replace: true })} />
    </>
  )
}

// Le professeur essaie son quiz : il le sait, et peut revenir à l'éditeur à tout moment
export function BandeauEssai({ quizId }) {
  return (
    <p className="alerte alerte-info bandeau-essai" role="status">
      <strong>{t('Mode essai :')}</strong>{' '}{t('vous jouez votre quiz comme un élève. Rien n’est compté (ni statistiques, ni classement).')}
      {quizId && <> <Link to={`/createur/quiz/${quizId}`}>{t('Retour à l’éditeur')}</Link></>}
    </p>
  )
}
