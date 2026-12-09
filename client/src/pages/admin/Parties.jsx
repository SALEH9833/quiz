import { useSearchParams } from 'react-router'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { ListeParties } from '../../composants/ListeParties.jsx'

// BF-A06 : toutes les parties d'un quiz, triables ; retirer (ou réintégrer) un score frauduleux
export function Parties() {
  const [url, setUrl] = useSearchParams()
  const publies = useApi('/admin/quiz?statut=PUBLIE')
  const quizId = url.get('quiz') ?? publies.donnees?.[0]?.id ?? ''
  const liste = useApi(quizId ? `/admin/parties?quizId=${quizId}` : null)
  const envoi = useEnvoi()

  function basculer(p) {
    const retirer = !p.retireeDuClassement
    if (retirer && !window.confirm(`Retirer le score de ${p.joueur} (${p.score} points) du classement ?`)) return
    envoi.envoyer(() => api.patch(`/admin/parties/${p.id}`, { retireeDuClassement: retirer })).then(liste.recharger).catch(() => {})
  }

  const titreQuiz = publies.donnees?.find((q) => q.id === quizId)?.titre ?? 'quiz'
  const action = (p) => (p.invite ? null : (
    <button type="button" className={`bouton bouton-lien${p.retireeDuClassement ? '' : ' danger'}`} disabled={envoi.envoi} onClick={() => basculer(p)}>
      {p.retireeDuClassement ? 'Réintégrer' : 'Retirer du classement'}
    </button>
  ))

  return (
    <>
      <EnTetePage titre="Scores"
        resume="Un score impossible (trop rapide, trop parfait) ? Retirez-le du classement : la partie reste dans l’historique du joueur." />
      <MessageErreur erreur={envoi.erreur ?? liste.erreur ?? publies.erreur} />
      {publies.donnees?.length > 0 && (
        <div className="filtres-boutons" role="tablist" aria-label="Choisir un quiz">
          {publies.donnees.map((q) => (
            <button key={q.id} type="button" role="tab" aria-selected={q.id === quizId}
              className={`pastille-bouton${q.id === quizId ? ' actif' : ''}`} onClick={() => setUrl({ quiz: q.id })}>
              {q.titre}
            </button>
          ))}
        </div>
      )}
      {liste.chargement && !liste.donnees && <Chargement />}
      {liste.donnees && (
        <ListeParties key={quizId} parties={liste.donnees.parties} titreQuiz={titreQuiz} action={action}
          vide="Aucune partie terminée pour ce quiz." />
      )}
    </>
  )
}
