import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { useApi } from '../hooks/useApi.js'
import { useSession } from '../session/useSession.js'
import { Chargement } from '../composants/Chargement.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { formaterDuree } from '../outils/format.js'

// BF-P06 : la correction complète, seulement une fois la partie terminée
export function Resultat() {
  const { id } = useParams()
  const { utilisateur } = useSession()
  const resultat = useApi(`/parties/${id}/resultat`)

  if (resultat.chargement) return <Chargement />
  if (resultat.erreur?.statut === 409) return <Navigate to={`/partie/${id}`} replace />   // pas finie
  if (resultat.erreur?.statut === 404 || resultat.erreur?.statut === 400) {
    return (
      <section className="page">
        <h1>Résultat introuvable</h1>
        <Link to="/">Voir les quiz</Link>
      </section>
    )
  }
  if (resultat.erreur) return <MessageErreur erreur={resultat.erreur} reessayer={resultat.recharger} />

  const r = resultat.donnees
  return (
    <section className="page">
      <p className="fil"><Link to={`/quiz/${r.quizId}`}>← {r.quiz}</Link></p>
      <div className="carte bilan">
        <p className="bilan-score">{r.score} <span>points</span></p>
        <p>{r.bonnesReponses} bonne{r.bonnesReponses > 1 ? 's' : ''} réponse{r.bonnesReponses > 1 ? 's' : ''} sur {r.nombreQuestions} · {formaterDuree(r.dureeSecondes)}</p>
        <div className="actions">
          <Link to={`/jouer/${r.quizId}`} className="bouton">Rejouer</Link>
          <Link to="/" className="bouton bouton-secondaire">Autres quiz</Link>
        </div>
        {!utilisateur && (
          <p className="alerte alerte-info">
            Partie jouée en invité : elle n’entre pas au classement. <Link to="/inscription">Créer un compte</Link>
          </p>
        )}
      </div>

      <Partager jeton={r.jetonPartage} titre={r.quiz} score={r.score} />

      <h2>Correction</h2>
      <ol className="correction">
        {r.questions.map((q) => (
          <li key={q.ordre} className={`carte ${q.correcte ? 'question-juste' : 'question-fausse'}`}>
            <p className="correction-entete">
              <span>{q.correcte ? '✔' : '✘'} Question {q.ordre}</span>
              <span>{q.points} pts</span>
            </p>
            <p className="correction-enonce">{q.enonce}</p>
            <ul className="correction-reponses">
              {q.reponses.map((rep) => (
                <li key={rep.id} className={rep.estCorrecte ? 'est-correcte' : rep.choisie ? 'choisie-fausse' : ''}>
                  {rep.estCorrecte ? '✔ ' : rep.choisie ? '✘ ' : ''}{rep.texte}
                  {rep.choisie && <em> — votre choix</em>}
                </li>
              ))}
            </ul>
            {q.explication && <p className="retour-explication">{q.explication}</p>}
          </li>
        ))}
      </ol>
    </section>
  )
}

// BF-P07 : un lien public, qui ne montre que le pseudo et le score (RG-15)
function Partager({ jeton, titre, score }) {
  const lien = `${window.location.origin}/partage/${jeton}`
  const [copie, setCopie] = useState(false)

  async function copier() {
    await navigator.clipboard.writeText(lien)
    setCopie(true)
    setTimeout(() => setCopie(false), 2000)
  }

  return (
    <div className="partage">
      <h2>Partager mon score</h2>
      <div className="partage-ligne">
        <input type="text" readOnly value={lien} aria-label="Lien de partage" onFocus={(e) => e.target.select()} />
        <button type="button" className="bouton bouton-secondaire" onClick={copier}>{copie ? 'Copié !' : 'Copier'}</button>
        {navigator.share && (
          <button
            type="button"
            className="bouton bouton-secondaire"
            onClick={() => navigator.share({ title: titre, text: `J'ai fait ${score} points au quiz « ${titre} » !`, url: lien }).catch(() => {})}
          >
            Partager…
          </button>
        )}
      </div>
    </div>
  )
}
