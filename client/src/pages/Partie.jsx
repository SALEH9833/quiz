import { useEffect, useEffectEvent, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { api } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { Chargement } from '../composants/Chargement.jsx'
import { Chrono } from '../composants/Chrono.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { Icone } from '../composants/Icone.jsx'

// BF-P04, BF-P05. On recharge toujours l'état depuis le serveur :
// actualiser la page reprend la question en cours SANS relancer le chrono.
export function Partie() {
  const { id } = useParams()
  const etat = useApi(`/parties/${id}`)

  if (etat.chargement) return <Chargement texte="Chargement de la partie…" />
  if (etat.erreur?.statut === 404 || etat.erreur?.statut === 400) {
    return (
      <section className="page">
        <h1>Partie introuvable</h1>
        <p>Cette partie n’existe pas, ou elle a été lancée depuis un autre navigateur.</p>
        <Link to="/">Voir les quiz</Link>
      </section>
    )
  }
  if (etat.erreur) return <MessageErreur erreur={etat.erreur} reessayer={etat.recharger} />
  if (etat.donnees.terminee) return <Navigate to={`/partie/${id}/resultat`} replace />

  // key : si le serveur renvoie un autre état (après « recharger »), on repart d'un jeu neuf
  return <Jeu key={etat.donnees.question.id} partieId={id} depart={etat.donnees} resynchroniser={etat.recharger} />
}

function Jeu({ partieId, depart, resynchroniser }) {
  const naviguer = useNavigate()
  const { quiz } = depart
  const [question, setQuestion] = useState(depart.question)
  // Le moment où le temps est écoulé, d'après ce que le serveur nous a dit
  const [fin, setFin] = useState(() => Date.now() + depart.tempsRestant * 1000)
  const [score, setScore] = useState(depart.score)
  const [choix, setChoix] = useState([])               // réponses cochées (QCM multiple)
  const [retour, setRetour] = useState(null)           // correction de la question précédente
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState(null)

  async function repondre(reponseIds) {
    if (envoi) return
    setEnvoi(true)
    setErreur(null)
    try {
      const r = await api.post(`/parties/${partieId}/reponses`, { questionId: question.id, reponseIds })
      if (r.terminee) {
        naviguer(`/partie/${partieId}/resultat`, { replace: true })
        return
      }
      // Le chrono de la question suivante tourne déjà côté serveur : on l'affiche tout de suite
      setRetour({ ...r, question, choisies: reponseIds })
      setScore(r.score)
      setQuestion(r.questionSuivante)
      setFin(Date.now() + r.tempsRestant * 1000)
      setChoix([])
    } catch (err) {
      // 409 « pas la question en cours » : un autre onglet a avancé → on se recale sur le serveur
      if (err.statut === 409) resynchroniser()
      else setErreur(err)
    } finally {
      setEnvoi(false)
    }
  }

  // Temps écoulé : on envoie ce qui est coché (le serveur appliquera RG-12)
  const tempsEcoule = useEffectEvent(() => repondre(choix))
  useEffect(() => {
    const minuteur = setTimeout(tempsEcoule, Math.max(0, fin - Date.now()))
    return () => clearTimeout(minuteur)
  }, [fin])

  const multiple = question.type === 'QCM_MULTIPLE'
  function basculer(id) {
    setChoix((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))
  }

  return (
    <section className="partie">
      {retour && <Retour retour={retour} />}
      <MessageErreur erreur={erreur} />

      <article className="plateau plateau-partie">
        <div className="plateau-haut">
          <span className="plateau-etape">{quiz.titre} · Question {question.ordre} / {question.nombreQuestions}</span>
          <span className="plateau-score">{score} <small>pts</small></span>
        </div>
        <div className="plateau-progression" aria-hidden="true">
          {Array.from({ length: question.nombreQuestions }, (_, i) => (
            <i key={i} className={i + 1 < question.ordre ? 'faite' : i + 1 === question.ordre ? 'en-cours-plein' : ''} />
          ))}
        </div>
        <Chrono fin={fin} total={quiz.tempsParQuestion} />

        <h1 className="plateau-question">{question.enonce}</h1>
        {question.extraitCode && <pre className="code code-sombre"><code>{question.extraitCode}</code></pre>}
        {question.image && <img className="illustration" src={question.image} alt="" />}
        {multiple && <p className="consigne">Plusieurs bonnes réponses : sélectionnez-les toutes, puis validez.</p>}

        <div className="plateau-reponses">
          {question.reponses.map((r, i) => {
            const cochee = choix.includes(r.id)
            return (
              <button
                key={r.id}
                type="button"
                className={`case-reponse${cochee ? ' allumee' : ''}`}
                aria-pressed={multiple ? cochee : undefined}
                disabled={envoi}
                onClick={() => (multiple ? basculer(r.id) : repondre([r.id]))}
              >
                <span className="lettre">{multiple && cochee ? <Icone nom="juste" taille={16} /> : 'ABCDEF'[i]}</span>
                {r.texte}
              </button>
            )
          })}
        </div>

        {multiple && (
          <button type="button" className="bouton bouton-pilule bouton-citron bouton-valider" disabled={envoi || choix.length === 0} onClick={() => repondre(choix)}>
            Valider ma réponse
          </button>
        )}
      </article>
    </section>
  )
}

// Le bandeau de correction de la question précédente (le détail complet est sur la page de résultat)
function Retour({ retour }) {
  const bonnes = retour.question.reponses.filter((r) => retour.bonnesReponses.includes(r.id)).map((r) => r.texte)
  let titre
  if (retour.correcte) titre = `Bonne réponse : +${retour.points} points`
  else if (retour.horsTemps || retour.choisies.length === 0) titre = 'Temps écoulé : pas de réponse'
  else titre = 'Mauvaise réponse'

  return (
    <div className={`retour ${retour.correcte ? 'retour-juste' : 'retour-faux'}`} role="status">
      <p className="retour-titre"><Icone nom={retour.correcte ? 'juste' : 'faux'} taille={18} /> {titre}</p>
      {!retour.correcte && <p>Il fallait répondre : <strong>{bonnes.join(', ')}</strong></p>}
      {retour.explication && <p className="retour-explication">{retour.explication}</p>}
    </div>
  )
}
