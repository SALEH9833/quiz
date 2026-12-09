import { useSearchParams } from 'react-router'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { colonnesParties } from '../../outils/colonnesParties.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { TableTriable } from '../../composants/TableTriable.jsx'

// BF-A06 : toutes les parties d'un quiz, triables ; retirer (ou réintégrer) un score frauduleux
export function Parties() {
  const [url, setUrl] = useSearchParams()
  const publies = useApi('/admin/quiz?statut=PUBLIE')
  const quizId = url.get('quiz') ?? publies.donnees?.[0]?.id ?? ''
  const liste = useApi(quizId ? `/admin/parties?quizId=${quizId}` : null)
  const action = useEnvoi()

  function basculer(p) {
    const retirer = !p.retireeDuClassement
    if (retirer && !window.confirm(`Retirer le score de ${p.joueur} (${p.score} points) du classement ?`)) return
    action.envoyer(() => api.patch(`/admin/parties/${p.id}`, { retireeDuClassement: retirer })).then(liste.recharger).catch(() => {})
  }

  const colonnes = [
    ...colonnesParties(),
    {
      cle: 'classement', titre: 'Classement', triable: false,
      rendu: (p) => (p.invite ? <span className="aide">invité</span> : (
        <button type="button" className={`bouton bouton-lien${p.retireeDuClassement ? '' : ' danger'}`} disabled={action.envoi} onClick={() => basculer(p)}>
          {p.retireeDuClassement ? 'Réintégrer' : 'Retirer'}
        </button>
      )),
    },
  ]

  return (
    <>
      <EnTetePage titre="Scores"
        resume="Un score impossible (trop rapide, trop parfait) ? Retirez-le du classement : la partie reste dans l’historique du joueur." />
      <MessageErreur erreur={action.erreur ?? liste.erreur ?? publies.erreur} />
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
        <TableTriable
          key={quizId}
          colonnes={colonnes}
          lignes={liste.donnees.parties}
          triInitial={{ cle: 'score', sens: 'desc' }}
          classeLigne={(p) => (p.retireeDuClassement ? 'inactif' : '')}
          vide="Aucune partie terminée pour ce quiz."
        />
      )}
    </>
  )
}
