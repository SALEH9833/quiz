import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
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
import { ImageReponse, TexteMath } from '../../composants/TexteMath.jsx'

const MESSAGES = {
  retirer: 'Quiz retiré du public : le professeur a reçu le motif par e-mail et peut le corriger.',
  depublier: 'Quiz dépublié : il redevient un brouillon.',
  archiver: 'Quiz archivé.',
}

// BF-A01, BF-A02 : relire un quiz en entier (bonnes réponses comprises) et, s'il ne va pas, le retirer
export function AdminQuizDetail() {
  const { id } = useParams()
  const { donnees: quiz, erreur, chargement, recharger } = useApi(`/admin/quiz/${id}`)
  const categories = useApi('/createur/categories')       // l'admin les voit toutes
  const action = useEnvoi()
  const [succes, setSucces] = useState('')
  const [refus, setRefus] = useState(null)        // null = formulaire fermé, sinon le texte du motif

  if (!quiz && chargement) return <Chargement />
  if (erreur) return <><LienRetour to="/admin/quiz">Quiz</LienRetour><MessageErreur erreur={erreur} /></>

  function decider(decision, motif) {
    const confirmations = { archiver: 'Archiver ce quiz ? Il disparaîtra du catalogue.', depublier: 'Remettre ce quiz en brouillon ? Il disparaîtra du catalogue, sans motif envoyé.' }
    if (confirmations[decision] && !window.confirm(confirmations[decision])) return
    setSucces('')
    action.envoyer(() => api.patch(`/admin/quiz/${id}`, { decision, motif }))
      .then(() => { setSucces(MESSAGES[decision]); setRefus(null); recharger() })
      .catch(() => {})
  }

  const categorie = quiz.categorieId ? categories.donnees?.categories.find((c) => c.id === quiz.categorieId)?.nom : 'Sans catégorie'
  return (
    <div>
      <LienRetour to="/admin/quiz">Quiz</LienRetour>
      <EnTetePage titre={quiz.titre} surTitre="Modération">
        <BadgeStatut statut={quiz.statut} />
      </EnTetePage>
      <p className="meta">
        {categorie} · <BadgeNiveau niveau={quiz.niveau} /> · {pluriel(quiz.nombreQuestions, 'question')} · {formaterDuree(quiz.dureeTotale)} au total
      </p>
      {quiz.description && <p>{quiz.description}</p>}
      {quiz.statut === 'REFUSE' && <p className="alerte alerte-erreur"><span><strong>Retiré par l’administration :</strong> {quiz.motifRefus}</span></p>}

      <MessageErreur erreur={action.erreur} />
      {succes && <p className="alerte alerte-succes" role="status">{succes}</p>}

      <div className="carte decisions">
        {refus !== null && (
          <form className="formulaire" onSubmit={(e) => { e.preventDefault(); decider('retirer', refus) }}>
            <ZoneTexte label="Motif du retrait (envoyé au professeur)" required minLength={5} maxLength={500} autoFocus
              aide="De 5 à 500 caractères. Dites précisément quoi corriger : il pourra republier une fois corrigé." value={refus} onChange={(e) => setRefus(e.target.value)} />
            <div className="actions-gauche">
              <button type="submit" className="bouton" disabled={action.envoi}>Retirer le quiz</button>
              <button type="button" className="bouton bouton-secondaire" onClick={() => setRefus(null)}>Annuler</button>
            </div>
          </form>
        )}
        {quiz.statut === 'PUBLIE' && refus === null && (
          <div className="actions-gauche">
            <Link to={`/quiz/${quiz.id}`}>Fiche publique</Link>
            <button type="button" className="bouton bouton-secondaire danger" disabled={action.envoi} onClick={() => setRefus('')}>Retirer avec un motif…</button>
            <button type="button" className="bouton bouton-secondaire" disabled={action.envoi} onClick={() => decider('depublier')}>Remettre en brouillon</button>
            <button type="button" className="bouton bouton-secondaire" disabled={action.envoi} onClick={() => decider('archiver')}>Archiver</button>
          </div>
        )}
        {quiz.statut === 'BROUILLON' && <p>Brouillon privé : son professeur le publiera quand il sera prêt.</p>}
        {quiz.statut === 'REFUSE' && <p>Retiré : le professeur peut le corriger puis le publier à nouveau.</p>}
        {quiz.statut === 'ARCHIVE' && <p>Archivé : il n’apparaît plus nulle part.</p>}
      </div>

      <h3>Questions</h3>
      <ol className="questions-editeur">
        {quiz.questions.map((q) => (
          <li key={q.id} className="carte apercu-question">
            <span className="meta">Question {q.ordre} · {TYPES_QUESTION.find((t) => t.valeur === q.type)?.libelle}</span>
            <TexteMath as="p" className="apercu-enonce" dir="auto" texte={q.enonce} />
            {q.extraitCode && <pre className="code"><code>{q.extraitCode}</code></pre>}
            {q.image && <img className="illustration" src={q.image} alt="" referrerPolicy="no-referrer" />}
            <ul className="correction-reponses">
              {q.reponses.map((r, i) => (
                <li key={r.id} className={r.estCorrecte ? 'est-correcte' : ''}><span className="lettre-mini">{q.type === 'ORDRE' || q.type === 'TROUS' ? i + 1 : 'ABCDEF'[i]}</span><ImageReponse src={r.image} />{q.type === 'NUMERIQUE' ? formaterNombre(r.texte, q.marge) : q.type === 'TROUS' ? variantes(r.texte) : <TexteMath texte={r.texte} />}{r.estCorrecte && <Icone nom="juste" taille={16} className="icone-juste" />}</li>
              ))}
            </ul>
            {q.explication ? <TexteMath as="p" className="retour-explication" dir="auto" texte={q.explication} /> : <p className="aide">Pas d’explication.</p>}
          </li>
        ))}
      </ol>
    </div>
  )
}
