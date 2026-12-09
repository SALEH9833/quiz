import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { useApi } from '../hooks/useApi.js'
import { useSession } from '../session/useSession.js'
import { Chargement } from '../composants/Chargement.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { Confettis, Medaille } from '../composants/Decor.jsx'
import { Icone } from '../composants/Icone.jsx'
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
    <section className="page-resultat">
      <p className="fil"><Link to={`/quiz/${r.quizId}`}>← {r.quiz}</Link></p>

      <div className="plateau plateau-bilan">
        <Confettis style={{ top: '-30px', right: '60px' }} />
        <Medaille numero={r.bonnesReponses} style={{ top: '-30px', right: '-20px', transform: 'rotate(10deg)' }} />
        <p className="plateau-categorie">{r.quiz}</p>
        <p className="bilan-message">{message(r.bonnesReponses, r.nombreQuestions)}</p>
        <p className="bilan-score">{r.score}<small> points</small></p>
        <div className="bilan-pastilles" aria-label={`${r.bonnesReponses} bonnes réponses sur ${r.nombreQuestions}`}>
          {r.questions.map((q) => <span key={q.ordre} className={q.correcte ? 'juste' : 'faux'}>{q.correcte ? '✓' : '✗'}</span>)}
        </div>
        <p className="bilan-detail">{r.bonnesReponses} bonne{r.bonnesReponses > 1 ? 's' : ''} réponse{r.bonnesReponses > 1 ? 's' : ''} sur {r.nombreQuestions} · {formaterDuree(r.dureeSecondes)}</p>
        <div className="plateau-actions">
          <Link to={`/jouer/${r.quizId}`} className="bouton bouton-pilule bouton-citron">Rejouer <Icone nom="fleche" taille={16} /></Link>
          <Link to={`/classement?quiz=${r.quizId}`} className="bouton bouton-pilule bouton-transparent"><Icone nom="trophee" taille={16} /> Classement</Link>
          <Link to="/" className="bouton bouton-pilule bouton-transparent">Autres quiz</Link>
        </div>
        {!utilisateur && (
          <p className="alerte alerte-plateau">
            Partie jouée en invité : elle n’entre pas au classement. <Link to="/inscription">Créer un compte</Link>
          </p>
        )}
      </div>

      <Partager jeton={r.jetonPartage} titre={r.quiz} score={r.score} />

      <h2 className="titre-serif feuille-titre">La correction</h2>
      <ol className="correction">
        {r.questions.map((q) => (
          <li key={q.ordre} className={`carte ${q.correcte ? 'question-juste' : 'question-fausse'}`}>
            <p className="correction-entete">
              <span>{q.correcte ? '✓' : '✗'} Question {q.ordre}</span>
              <span className="correction-points">{q.correcte ? `+${q.points}` : '0'} pts</span>
            </p>
            <p className="correction-enonce">{q.enonce}</p>
            <ul className="correction-reponses">
              {q.reponses.map((rep, i) => (
                <li key={rep.id} className={rep.estCorrecte ? 'est-correcte' : rep.choisie ? 'choisie-fausse' : ''}>
                  <span className="lettre-mini">{'ABCDEF'[i]}</span>
                  {rep.texte}
                  {rep.choisie && <em>votre choix</em>}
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

// Un mot selon le nombre de bonnes réponses
function message(bonnes, total) {
  const taux = total ? bonnes / total : 0
  if (taux === 1) return 'Sans faute !'
  if (taux >= 0.8) return 'Excellent !'
  if (taux >= 0.5) return 'Bien joué !'
  if (taux > 0) return 'Ça viendra !'
  return 'Retentez votre chance !'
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
    <div className="carte partage">
      <h2 className="titre-carte">Partager mon score</h2>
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
