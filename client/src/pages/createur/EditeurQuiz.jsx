import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { useSession } from '../../session/useSession.js'
import { BadgeStatut } from '../../composants/BadgeStatut.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { MINIMUM_QUESTIONS, MODIFIABLES, TYPES_QUESTION } from '../../outils/statuts.js'
import { EditeurQuestion } from './EditeurQuestion.jsx'
import { FormulaireQuiz } from './FormulaireQuiz.jsx'
import { LienRetour } from '../../composants/LienRetour.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { Icone } from '../../composants/Icone.jsx'

// BF-C01 à BF-C04 : modifier un quiz, gérer ses questions, le soumettre
export function EditeurQuiz() {
  const { id } = useParams()
  const naviguer = useNavigate()
  const { utilisateur } = useSession()
  const { donnees: quiz, erreur, chargement, recharger } = useApi(`/createur/quiz/${id}`)
  const action = useEnvoi()              // erreurs des boutons (supprimer, monter, soumettre…)
  const [edition, setEdition] = useState(null)   // null, 'nouvelle' ou l'id de la question modifiée

  if (!quiz && chargement) return <Chargement />
  if (erreur?.statut === 404 || erreur?.statut === 400) {
    return (
      <section className="page">
        <h1>Quiz introuvable</h1>
        <LienRetour to="/createur">Mes quiz</LienRetour>
      </section>
    )
  }
  if (erreur) return <MessageErreur erreur={erreur} reessayer={recharger} />

  const modifiable = MODIFIABLES.includes(quiz.statut)
  const questions = quiz.questions
  const manque = Math.max(0, MINIMUM_QUESTIONS - questions.length)

  // Lance une action sur le serveur, puis recharge le quiz
  function agir(appel, { confirmation } = {}) {
    if (confirmation && !window.confirm(confirmation)) return
    action.envoyer(appel).then(recharger).catch(() => {})
  }

  function deplacer(index, decalage) {
    const ids = questions.map((q) => q.id)
    const [deplacee] = ids.splice(index, 1)
    ids.splice(index + decalage, 0, deplacee)
    agir(() => api.put(`/createur/quiz/${id}/ordre`, { questionIds: ids }))
  }

  async function enregistrerQuestion(corps) {
    if (edition === 'nouvelle') await api.post(`/createur/quiz/${id}/questions`, corps)
    else await api.patch(`/createur/questions/${edition}`, corps)
    setEdition(null)
    recharger()
  }

  function supprimerQuiz() {
    if (!window.confirm(`Supprimer définitivement « ${quiz.titre} » ?`)) return
    action.envoyer(() => api.supprimer(`/createur/quiz/${id}`)).then(() => naviguer('/createur', { replace: true })).catch(() => {})
  }

  return (
    <section>
      <LienRetour to="/createur">Mes quiz</LienRetour>
      <EnTetePage titre={quiz.titre} surTitre="Modifier un quiz">
        <BadgeStatut statut={quiz.statut} />
      </EnTetePage>

      <Bandeau quiz={quiz} />
      <MessageErreur erreur={action.erreur} />

      {modifiable && (
        <>
          <h2>Informations</h2>
          <FormulaireQuiz quiz={quiz} libelle="Enregistrer"
            enregistrer={(champs) => api.patch(`/createur/quiz/${id}`, champs).then(recharger)} />
        </>
      )}

      <div className="titre-actions">
        <h2>Questions ({questions.length})</h2>
        {modifiable && edition === null && (
          <button type="button" className="bouton" onClick={() => setEdition('nouvelle')}>+ Ajouter une question</button>
        )}
      </div>

      {questions.length === 0 && edition === null && <p className="vide">Aucune question pour l’instant.</p>}

      <ol className="questions-editeur">
        {questions.map((q, i) => (
          <li key={q.id}>
            {edition === q.id ? (
              <EditeurQuestion question={q} enregistrer={enregistrerQuestion} annuler={() => setEdition(null)} />
            ) : (
              <article className="carte apercu-question">
                <div className="apercu-entete">
                  <span className="meta">Question {q.ordre} · {TYPES_QUESTION.find((t) => t.valeur === q.type)?.libelle}</span>
                  {modifiable && edition === null && (
                    <span className="outils">
                      <button type="button" className="bouton-icone" disabled={i === 0 || action.envoi} onClick={() => deplacer(i, -1)} aria-label={`Monter la question ${q.ordre}`}>↑</button>
                      <button type="button" className="bouton-icone" disabled={i === questions.length - 1 || action.envoi} onClick={() => deplacer(i, 1)} aria-label={`Descendre la question ${q.ordre}`}>↓</button>
                      <button type="button" className="bouton bouton-lien" onClick={() => setEdition(q.id)}>Modifier</button>
                      <button type="button" className="bouton bouton-lien danger"
                        onClick={() => agir(() => api.supprimer(`/createur/questions/${q.id}`), { confirmation: `Supprimer la question ${q.ordre} ?` })}>
                        Supprimer
                      </button>
                    </span>
                  )}
                </div>
                <p className="apercu-enonce">{q.enonce}</p>
                {q.extraitCode && <pre className="code"><code>{q.extraitCode}</code></pre>}
                <ul className="correction-reponses">
                  {q.reponses.map((r, i) => (
                    <li key={r.id} className={r.estCorrecte ? 'est-correcte' : ''}><span className="lettre-mini">{'ABCDEF'[i]}</span>{r.texte}{r.estCorrecte && <Icone nom="juste" taille={16} className="icone-juste" />}</li>
                  ))}
                </ul>
              </article>
            )}
          </li>
        ))}
      </ol>

      {edition === 'nouvelle' && <EditeurQuestion enregistrer={enregistrerQuestion} annuler={() => setEdition(null)} />}

      {modifiable && (
        <div className="carte zone-soumission">
          {quiz.statut === 'BROUILLON' ? (
            <>
              <p>
                {manque > 0
                  ? `Encore ${manque} question${manque > 1 ? 's' : ''} avant de pouvoir soumettre (minimum ${MINIMUM_QUESTIONS}).`
                  : 'Votre quiz est prêt : soumettez-le à un administrateur. Il ne sera plus modifiable pendant la validation.'}
              </p>
              <div className="actions-gauche">
                <button type="button" className="bouton" disabled={manque > 0 || action.envoi || edition !== null}
                  onClick={() => agir(() => api.post(`/createur/quiz/${id}/soumettre`), { confirmation: 'Soumettre ce quiz à validation ?' })}>
                  Soumettre à validation
                </button>
                {utilisateur.role === 'ADMIN' && (
                  <button type="button" className="bouton bouton-secondaire" disabled={manque > 0 || action.envoi || edition !== null}
                    onClick={() => agir(() => api.patch(`/admin/quiz/${id}`, { decision: 'publier' }), { confirmation: 'Publier directement ce quiz ?' })}>
                    Publier directement
                  </button>
                )}
                <button type="button" className="bouton bouton-lien danger" disabled={action.envoi} onClick={supprimerQuiz}>Supprimer le quiz</button>
              </div>
            </>
          ) : (
            <p>Modifiez le quiz pour tenir compte du motif : il redeviendra un brouillon, que vous pourrez soumettre à nouveau.</p>
          )}
        </div>
      )}
    </section>
  )
}

function Bandeau({ quiz }) {
  if (quiz.statut === 'REFUSE') {
    return <p className="alerte alerte-erreur"><span><strong>Refusé :</strong> {quiz.motifRefus}</span></p>
  }
  if (quiz.statut === 'SOUMIS') {
    return <p className="alerte alerte-info">En attente de validation par un administrateur : le quiz n’est plus modifiable pour l’instant.</p>
  }
  if (quiz.statut === 'PUBLIE') {
    return (
      <p className="alerte alerte-info">
        Publié : il n’est plus modifiable. <Link to={`/quiz/${quiz.id}`}>Fiche publique</Link> · <Link to={`/createur/quiz/${quiz.id}/statistiques`}>Statistiques</Link>
      </p>
    )
  }
  if (quiz.statut === 'ARCHIVE') return <p className="alerte alerte-info">Archivé : il n’apparaît plus dans le catalogue.</p>
  return null
}
