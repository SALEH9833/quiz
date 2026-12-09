import { useSearchParams } from 'react-router'
import { useApi } from '../../hooks/useApi.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { RapportQuiz } from './RapportQuiz.jsx'

// Choisir un de mes quiz déjà jouables, et voir son rapport
export function Rapports() {
  const [url, setUrl] = useSearchParams()
  const { donnees, erreur, chargement, recharger } = useApi('/createur/quiz')
  // Les quiz publiés d'abord, les archivés ensuite
  const jouables = [...(donnees?.filter((q) => q.statut === 'PUBLIE') ?? []), ...(donnees?.filter((q) => q.statut === 'ARCHIVE') ?? [])]
  const quizId = url.get('quiz') ?? jouables[0]?.id ?? ''

  return (
    <>
      <EnTetePage titre="Rapports" resume="Pour chaque quiz publié : les chiffres, la réussite par question et la liste des joueurs." />
      {chargement && !donnees && <Chargement />}
      <MessageErreur erreur={erreur} reessayer={recharger} />
      {donnees && jouables.length === 0 && <p className="vide">Aucun de vos quiz n’est encore publié.</p>}
      {jouables.length > 0 && (
        <>
          <div className="filtres-boutons" role="tablist" aria-label="Choisir un quiz">
            {jouables.map((q) => (
              <button key={q.id} type="button" role="tab" aria-selected={q.id === quizId}
                className={`pastille-bouton${q.id === quizId ? ' actif' : ''}`} onClick={() => setUrl({ quiz: q.id })}>
                {q.titre}
              </button>
            ))}
          </div>
          <RapportQuiz key={quizId} quizId={quizId} titreQuiz={jouables.find((q) => q.id === quizId)?.titre ?? 'quiz'} />
        </>
      )}
    </>
  )
}
