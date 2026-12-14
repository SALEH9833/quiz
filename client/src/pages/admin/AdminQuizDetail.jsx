import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { useSession } from '../../session/useSession.js'
import { BadgeNiveau } from '../../composants/BadgeNiveau.jsx'
import { BadgeStatut } from '../../composants/BadgeStatut.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { ZoneTexte } from '../../composants/ZoneTexte.jsx'
import { formaterDuree, pluriel } from '../../outils/format.js'
import { TYPES_QUESTION } from '../../outils/statuts.js'
import { LienRetour } from '../../composants/LienRetour.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { formaterNombre } from '../../outils/nombre.js'
import { variantes } from '../../outils/trous.js'

const MESSAGES = {
  valider: 'Quiz validé : il est publié.',
  refuser: 'Quiz refusé : le créateur verra le motif.',
  publier: 'Quiz publié.',
  depublier: 'Quiz dépublié : il redevient un brouillon.',
  archiver: 'Quiz archivé.',
}

// BF-A01, BF-A02 : relire un quiz en entier (bonnes réponses comprises) et décider
export function AdminQuizDetail() {
  const { id } = useParams()
  const { utilisateur } = useSession()
  const { donnees: quiz, erreur, chargement, recharger } = useApi(`/admin/quiz/${id}`)
  const categories = useApi('/createur/categories')       // l'admin les voit toutes
  const action = useEnvoi()
  const [succes, setSucces] = useState('')
  const [refus, setRefus] = useState(null)        // null = formulaire fermé, sinon le texte du motif

  if (!quiz && chargement) return <Chargement />
  if (erreur) return <><LienRetour to="/admin/quiz">Quiz à valider</LienRetour><MessageErreur erreur={erreur} /></>

  function decider(decision, motif) {
    const confirmations = { archiver: 'Archiver ce quiz ? Il disparaîtra du catalogue.', depublier: 'Dépublier ce quiz ?' }
    if (confirmations[decision] && !window.confirm(confirmations[decision])) return
    setSucces('')
    action.envoyer(() => api.patch(`/admin/quiz/${id}`, { decision, motif }))
      .then(() => { setSucces(MESSAGES[decision]); setRefus(null); recharger() })
      .catch(() => {})
  }

  const categorie = quiz.categorieId ? categories.donnees?.categories.find((c) => c.id === quiz.categorieId)?.nom : 'Sans catégorie'
  return (
    <div>
      <LienRetour to="/admin/quiz">Quiz à valider</LienRetour>
      <EnTetePage titre={quiz.titre} surTitre="Relecture">
        <BadgeStatut statut={quiz.statut} />
      </EnTetePage>
      <p className="meta">
        {categorie} · <BadgeNiveau niveau={quiz.niveau} /> · {pluriel(quiz.nombreQuestions, 'question')} · {formaterDuree(quiz.dureeTotale)} au total
      </p>
      {quiz.description && <p>{quiz.description}</p>}
      {quiz.statut === 'REFUSE' && <p className="alerte alerte-erreur"><span><strong>Motif du refus :</strong> {quiz.motifRefus}</span></p>}

      <MessageErreur erreur={action.erreur} />
      {succes && <p className="alerte alerte-succes" role="status">{succes}</p>}

      <div className="carte decisions">
        {quiz.statut === 'SOUMIS' && refus === null && (
          <div className="actions-gauche">
            <button type="button" className="bouton" disabled={action.envoi} onClick={() => decider('valider')}>Valider et publier</button>
            <button type="button" className="bouton bouton-secondaire danger" disabled={action.envoi} onClick={() => setRefus('')}>Refuser…</button>
          </div>
        )}
        {refus !== null && (
          <form className="formulaire" onSubmit={(e) => { e.preventDefault(); decider('refuser', refus) }}>
            <ZoneTexte label="Motif du refus (montré au créateur)" required minLength={5} maxLength={500} autoFocus
              aide="De 5 à 500 caractères. Dites précisément quoi corriger." value={refus} onChange={(e) => setRefus(e.target.value)} />
            <div className="actions-gauche">
              <button type="submit" className="bouton" disabled={action.envoi}>Confirmer le refus</button>
              <button type="button" className="bouton bouton-secondaire" onClick={() => setRefus(null)}>Annuler</button>
            </div>
          </form>
        )}
        {quiz.statut === 'PUBLIE' && (
          <div className="actions-gauche">
            <Link to={`/quiz/${quiz.id}`}>Fiche publique</Link>
            <button type="button" className="bouton bouton-secondaire" disabled={action.envoi} onClick={() => decider('depublier')}>Dépublier</button>
            <button type="button" className="bouton bouton-secondaire danger" disabled={action.envoi} onClick={() => decider('archiver')}>Archiver</button>
          </div>
        )}
        {quiz.statut === 'BROUILLON' && (quiz.createurId === utilisateur.id ? (
          <button type="button" className="bouton" disabled={action.envoi} onClick={() => decider('publier')}>Publier directement</button>
        ) : <p>Brouillon : en cours d’écriture par son créateur.</p>)}
        {['REFUSE', 'ARCHIVE'].includes(quiz.statut) && <p>Aucune décision possible dans cet état.</p>}
      </div>

      <h3>Questions</h3>
      <ol className="questions-editeur">
        {quiz.questions.map((q) => (
          <li key={q.id} className="carte apercu-question">
            <span className="meta">Question {q.ordre} · {TYPES_QUESTION.find((t) => t.valeur === q.type)?.libelle}</span>
            <p className="apercu-enonce" dir="auto">{q.enonce}</p>
            {q.extraitCode && <pre className="code"><code>{q.extraitCode}</code></pre>}
            {q.image && <img className="illustration" src={q.image} alt="" referrerPolicy="no-referrer" />}
            <ul className="correction-reponses">
              {q.reponses.map((r, i) => (
                <li key={r.id} className={r.estCorrecte ? 'est-correcte' : ''}><span className="lettre-mini">{q.type === 'ORDRE' || q.type === 'TROUS' ? i + 1 : 'ABCDEF'[i]}</span>{q.type === 'NUMERIQUE' ? formaterNombre(r.texte, q.marge) : q.type === 'TROUS' ? variantes(r.texte) : r.texte}{r.estCorrecte && <Icone nom="juste" taille={16} className="icone-juste" />}</li>
              ))}
            </ul>
            {q.explication ? <p className="retour-explication" dir="auto">{q.explication}</p> : <p className="aide">Pas d’explication.</p>}
          </li>
        ))}
      </ol>
    </div>
  )
}
