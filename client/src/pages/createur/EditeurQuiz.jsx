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
import { ImportQuestions } from './ImportQuestions.jsx'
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
  const [edition, setEdition] = useState(null)   // null, 'nouvelle', 'import' ou l'id de la question modifiée
  const [importees, setImportees] = useState(0)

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

      {quiz.statut === 'BROUILLON' && (
        <div className="carte carte-progression">
          <div className="progression-texte">
            <strong>{questions.length} / {MINIMUM_QUESTIONS} questions minimum</strong>
            <span>
              {manque > 0
                ? `Encore ${manque} question${manque > 1 ? 's' : ''} avant de pouvoir soumettre.`
                : 'Prêt à être soumis. Pendant la validation, le quiz ne sera plus modifiable.'}
            </span>
            <span className="progression-barre"><span style={{ width: `${Math.min(100, (questions.length / MINIMUM_QUESTIONS) * 100)}%` }} /></span>
          </div>
          {quiz.mode === 'EXAMEN' ? (
            <div className="actions-gauche">
              <Link to={`/createur/examens/${id}`} className="bouton bouton-pilule">
                <Icone nom="examen" taille={16} /> Élèves et ouverture de l’examen
              </Link>
            </div>
          ) : (
          <div className="actions-gauche">
            <button type="button" className="bouton bouton-pilule" disabled={manque > 0 || action.envoi || edition !== null}
              onClick={() => agir(() => api.post(`/createur/quiz/${id}/soumettre`), { confirmation: 'Soumettre ce quiz à validation ?' })}>
              Soumettre à validation
            </button>
            {utilisateur.role === 'ADMIN' && (
              <button type="button" className="bouton bouton-pilule bouton-secondaire" disabled={manque > 0 || action.envoi || edition !== null}
                onClick={() => agir(() => api.patch(`/admin/quiz/${id}`, { decision: 'publier' }), { confirmation: 'Publier directement ce quiz ?' })}>
                Publier directement
              </button>
            )}
          </div>
          )}
        </div>
      )}

      {modifiable && (
        <>
          <h2 className="titre-section">Informations</h2>
          <FormulaireQuiz quiz={quiz} libelle="Enregistrer"
            enregistrer={(champs) => api.patch(`/createur/quiz/${id}`, champs).then(recharger)} />
        </>
      )}

      <div className="titre-actions titre-section">
        <h2>Questions <span className="segments-nombre">{questions.length}</span></h2>
        {modifiable && edition === null && (
          <span className="titre-boutons">
            <button type="button" className="bouton bouton-secondaire bouton-pilule" onClick={() => { setImportees(0); setEdition('import') }}>
              <Icone nom="excel" taille={16} /> Importer (Excel, CSV)
            </button>
            <button type="button" className="bouton bouton-pilule" onClick={() => setEdition('nouvelle')}>
              <Icone nom="plus" taille={16} /> Ajouter une question
            </button>
          </span>
        )}
      </div>
      {importees > 0 && <p className="alerte alerte-succes" role="status">{importees} question{importees > 1 ? 's' : ''} importée{importees > 1 ? 's' : ''}.</p>}
      {edition === 'import' && (
        <ImportQuestions quizId={id} fermer={() => setEdition(null)}
          importe={(n) => { setImportees(n); setEdition(null); recharger() }} />
      )}

      

      <ol className="grille-cartes grille-cartes-larges">
        {questions.map((q, i) => (
          edition === q.id ? (
            <li key={q.id} className="carte-pleine-largeur">
              <EditeurQuestion question={q} enregistrer={enregistrerQuestion} annuler={() => setEdition(null)} />
            </li>
          ) : (
            <li key={q.id} className="carte-element">
              <div className="carte-element-haut">
                <span className="icone-tuile numero-question">{q.ordre}</span>
                <div className="carte-element-titre">
                  <strong>{q.enonce}</strong>
                  <small>{TYPES_QUESTION.find((t) => t.valeur === q.type)?.libelle}</small>
                </div>
              </div>
              {q.extraitCode && <pre className="code"><code>{q.extraitCode}</code></pre>}
              <ul className="correction-reponses">
                {q.reponses.map((r, j) => (
                  <li key={r.id} className={r.estCorrecte ? 'est-correcte' : ''}>
                    <span className="lettre-mini">{'ABCDEF'[j]}</span>{r.texte}
                    {r.estCorrecte && <Icone nom="juste" taille={16} className="icone-juste" />}
                  </li>
                ))}
              </ul>
              {modifiable && edition === null && (
                <div className="carte-actions">
                  <button type="button" className="bouton-icone" disabled={i === 0 || action.envoi} onClick={() => deplacer(i, -1)}
                    aria-label={`Monter la question ${q.ordre}`} title="Monter"><Icone nom="triMonte" taille={16} /></button>
                  <button type="button" className="bouton-icone" disabled={i === questions.length - 1 || action.envoi} onClick={() => deplacer(i, 1)}
                    aria-label={`Descendre la question ${q.ordre}`} title="Descendre"><Icone nom="triDescend" taille={16} /></button>
                  <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => setEdition(q.id)}>
                    <Icone nom="modifier" taille={16} /> Modifier
                  </button>
                  <button type="button" className="bouton bouton-danger bouton-petit pousse-droite"
                    aria-label={`Supprimer la question ${q.ordre}`}
                    onClick={() => agir(() => api.supprimer(`/createur/questions/${q.id}`), { confirmation: `Supprimer la question ${q.ordre} ?` })}>
                    <Icone nom="supprimer" taille={16} /> Supprimer
                  </button>
                </div>
              )}
            </li>
          )
        ))}
        {modifiable && edition === null && (
          <li>
            <button type="button" className="carte-ajout" onClick={() => setEdition('nouvelle')}>
              <span className="icone-tuile"><Icone nom="plus" /></span>
              Ajouter une question
            </button>
          </li>
        )}
      </ol>

      {edition === 'nouvelle' && <div className="carte-pleine-largeur"><EditeurQuestion enregistrer={enregistrerQuestion} annuler={() => setEdition(null)} /></div>}

      {quiz.statut === 'REFUSE' && (
        <p className="alerte alerte-info">Modifiez le quiz pour tenir compte du motif : il redeviendra un brouillon, que vous pourrez soumettre à nouveau.</p>
      )}

      {modifiable && (
        <div className="zone-danger">
          <button type="button" className="bouton bouton-danger" disabled={action.envoi} onClick={supprimerQuiz}>
            <Icone nom="supprimer" taille={16} /> Supprimer ce quiz
          </button>
        </div>
      )}
    </section>
  )
}

function Bandeau({ quiz }) {
  if (quiz.mode === 'EXAMEN' && quiz.statut !== 'BROUILLON') {
    return (
      <p className="alerte alerte-info">
        Examen {quiz.statut === 'PUBLIE' ? 'ouvert' : 'fermé'} : les questions ne sont plus modifiables.{' '}
        <Link to={`/createur/examens/${quiz.id}`}>Élèves et résultats</Link>
      </p>
    )
  }
  if (quiz.statut === 'REFUSE') {
    return <p className="alerte alerte-erreur"><span><strong>Refusé :</strong> {quiz.motifRefus}</span></p>
  }
  if (quiz.statut === 'SOUMIS') {
    return <p className="alerte alerte-info">En attente de validation par un administrateur : le quiz n’est plus modifiable pour l’instant.</p>
  }
  if (quiz.statut === 'PUBLIE') {
    return (
      <p className="alerte alerte-info">
        Publié : il n’est plus modifiable. <Link to={`/createur/quiz/${quiz.id}/statistiques`}>Voir le rapport</Link>
      </p>
    )
  }
  if (quiz.statut === 'ARCHIVE') return <p className="alerte alerte-info">Archivé : il n’apparaît plus dans le catalogue.</p>
  return null
}
